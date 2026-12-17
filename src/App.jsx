import React,{useEffect,useMemo,useState} from "react";
import {onAuthStateChanged,signInWithEmailAndPassword,signOut} from "firebase/auth";
import {addDoc,collection,deleteDoc,doc,onSnapshot,orderBy,query,serverTimestamp} from "firebase/firestore";
import {auth,db} from "./firebase";

const money = n => `Rs. ${Number(n||0).toLocaleString("en-LK")}`;
const aliasEmail = username => `${username.trim().toLowerCase()}@rjindoor.local`;

export default function App(){
  const [user,setUser]=useState(null),[authReady,setAuthReady]=useState(false);
  const [username,setUsername]=useState(""),[password,setPassword]=useState(""),[loginError,setLoginError]=useState("");
  const [bookings,setBookings]=useState([]),[tab,setTab]=useState("Dashboard"),[busy,setBusy]=useState(false);
  const [form,setForm]=useState({customer:"",phone:"",date:new Date().toISOString().slice(0,10),start:"09:00",end:"10:00",source:"WhatsApp",price:"",discount:"0",advance:"0",notes:""});
  useEffect(()=>onAuthStateChanged(auth,u=>{setUser(u);setAuthReady(true)}),[]);
  useEffect(()=>{
    if(!user)return;
    const q=query(collection(db,"bookings"),orderBy("createdAt","desc"));
    return onSnapshot(q,s=>setBookings(s.docs.map(d=>({id:d.id,...d.data()}))),e=>console.error(e));
  },[user]);
  const today=new Date().toISOString().slice(0,10);
  const todayBookings=bookings.filter(b=>b.date===today);
  const todayIncome=todayBookings.reduce((a,b)=>a+Number(b.advance||0),0);
  const totalBalance=bookings.reduce((a,b)=>a+Math.max(0,Number(b.price||0)-Number(b.discount||0)-Number(b.advance||0)),0);
  async function login(e){e.preventDefault();setLoginError("");try{await signInWithEmailAndPassword(auth,aliasEmail(username),password)}catch(err){setLoginError("Login failed. Check username/password and Firebase admin setup.")}}
  async function saveBooking(e){
    e.preventDefault();setBusy(true);
    try{
      const startAt=new Date(`${form.date}T${form.start}`),endAt=new Date(`${form.date}T${form.end}`);
      if(!form.customer.trim()||!form.phone.trim()||!form.price||endAt<=startAt)throw new Error("Please check customer details, price and time.");
      const clash=bookings.some(b=>b.date===form.date && b.status!=="Cancelled" && form.start<b.end && form.end>b.start);
      if(clash)throw new Error("This time overlaps an existing booking.");
      await addDoc(collection(db,"bookings"),{...form,price:Number(form.price),discount:Number(form.discount||0),advance:Number(form.advance||0),balance:Math.max(0,Number(form.price)-Number(form.discount||0)-Number(form.advance||0)),status:"Confirmed",createdBy:user.uid,createdAt:serverTimestamp()});
      setForm(f=>({...f,customer:"",phone:"",price:"",discount:"0",advance:"0",notes:""}));setTab("Bookings");alert("Booking saved.");
    }catch(err){alert(err.message||"Could not save booking.");}finally{setBusy(false)}
  }
  async function removeBooking(id){if(confirm("Delete this booking?"))await deleteDoc(doc(db,"bookings",id))}
  if(!authReady)return <div className="loading">Loading RJ INDOOR…</div>;
  if(!user)return <main className="login-wrap"><section className="login-card"><div className="brand-mark">RJ</div><h1>RJ INDOOR</h1><p>Booking Management</p><form onSubmit={login}><label>Username</label><input value={username} onChange={e=>setUsername(e.target.value)} placeholder="e.g. hansaja" required/><label>Password</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password" required/><button className="primary">Sign in</button>{loginError&&<p className="error">{loginError}</p>}</form><small>Authorized administrators only</small></section></main>;
  return <div className="app"><header><div className="brand"><div className="brand-mark small">RJ</div><div><b>RJ INDOOR</b><small>BOOKING MANAGER</small></div></div><button className="ghost" onClick={()=>signOut(auth)}>Sign out</button></header>
  <nav>{["Dashboard","Bookings","New Booking","Reports"].map(x=><button className={tab===x?"active":""} onClick={()=>setTab(x)} key={x}>{x}</button>)}</nav>
  <main>
  {tab==="Dashboard"&&<><h2>Dashboard</h2><p className="muted">Today at a glance</p><div className="stats"><article><span>Today's Bookings</span><strong>{todayBookings.length}</strong></article><article><span>Advance Collected Today</span><strong>{money(todayIncome)}</strong></article><article><span>Outstanding Balance</span><strong>{money(totalBalance)}</strong></article></div><h3>Today's Schedule</h3><BookingList items={todayBookings} onDelete={removeBooking}/></>}
  {tab==="Bookings"&&<><h2>All Bookings</h2><BookingList items={bookings} onDelete={removeBooking}/></>}
  {tab==="New Booking"&&<><h2>New Booking</h2><form className="booking-form" onSubmit={saveBooking}>
    <label>Customer Name</label><input value={form.customer} onChange={e=>setForm({...form,customer:e.target.value})} required/>
    <label>Phone Number</label><input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} required/>
    <div className="two"><div><label>Date</label><input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></div><div><label>Booking Source</label><select value={form.source} onChange={e=>setForm({...form,source:e.target.value})}><option>WhatsApp</option><option>Phone Call</option><option>Walk-in</option><option>Facebook</option><option>Other</option></select></div></div>
    <div className="two"><div><label>Start Time</label><input type="time" value={form.start} onChange={e=>setForm({...form,start:e.target.value})}/></div><div><label>End Time</label><input type="time" value={form.end} onChange={e=>setForm({...form,end:e.target.value})}/></div></div>
    <div className="two"><div><label>Price (LKR)</label><input type="number" min="0" value={form.price} onChange={e=>setForm({...form,price:e.target.value})} required/></div><div><label>Discount (LKR)</label><input type="number" min="0" value={form.discount} onChange={e=>setForm({...form,discount:e.target.value})}/></div></div>
    <label>Advance Payment (LKR)</label><input type="number" min="0" value={form.advance} onChange={e=>setForm({...form,advance:e.target.value})}/>
    <label>Notes</label><textarea value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/>
    <div className="balance">Balance Due: <b>{money(Math.max(0,Number(form.price||0)-Number(form.discount||0)-Number(form.advance||0)))}</b></div>
    <button className="primary" disabled={busy}>{busy?"Saving…":"Save Booking"}</button></form></>}
  {tab==="Reports"&&<><h2>Reports</h2><div className="stats"><article><span>Total Bookings</span><strong>{bookings.length}</strong></article><article><span>Advance Received</span><strong>{money(bookings.reduce((a,b)=>a+Number(b.advance||0),0))}</strong></article><article><span>Balance Due</span><strong>{money(totalBalance)}</strong></article></div><p className="muted">Reports use the bookings currently stored in your Firebase database.</p></>}
  </main><footer>RJ INDOOR · Kotikawatta · 0713861608</footer></div>
}
function BookingList({items,onDelete}){if(!items.length)return <div className="empty">No bookings yet.</div>;return <div className="booking-list">{items.map(b=><article className="booking" key={b.id}><div><b>{b.customer}</b><small>{b.date} · {b.start}–{b.end} · {b.source}</small><small>{b.phone}</small></div><div className="booking-money"><b>{money(b.price)}</b><small>Advance {money(b.advance)} · Due {money(b.balance)}</small><button className="delete" onClick={()=>onDelete(b.id)}>Delete</button></div></article>)}</div>}
