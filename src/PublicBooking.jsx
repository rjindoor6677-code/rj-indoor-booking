import React,{useState} from "react";
import {addDoc,collection,serverTimestamp} from "firebase/firestore";
import {db} from "./firebase";
const today=()=>new Date().toISOString().slice(0,10);
export default function PublicBooking(){
 const [form,setForm]=useState({customer:"",phone:"",date:today(),start:"09:00",end:"10:00",notes:""});
 const [sent,setSent]=useState(false),[busy,setBusy]=useState(false);
 async function submit(e){e.preventDefault();if(form.end<=form.start){alert("End time must be after start time.");return;}setBusy(true);try{await addDoc(collection(db,"bookingRequests"),{...form,status:"Pending",createdAt:serverTimestamp()});setSent(true);}catch(err){alert("Could not send request. Please call RJ INDOOR.");}finally{setBusy(false);}}
 return <main className="login-wrap"><section className="login-card"><div className="brand-mark">RJ</div><h1>RJ INDOOR</h1><p>Online Booking Request</p>{sent?<><h3>Request received!</h3><p>Our team will contact you to confirm availability and price.</p></>:<form onSubmit={submit}><label>Your Name</label><input value={form.customer} onChange={e=>setForm({...form,customer:e.target.value})} required/><label>Phone Number</label><input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} required/><label>Preferred Date</label><input type="date" min={today()} value={form.date} onChange={e=>setForm({...form,date:e.target.value})} required/><div className="two"><div><label>Start Time</label><input type="time" value={form.start} onChange={e=>setForm({...form,start:e.target.value})} required/></div><div><label>End Time</label><input type="time" value={form.end} onChange={e=>setForm({...form,end:e.target.value})} required/></div></div><label>Notes</label><textarea value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/><button className="primary" disabled={busy}>{busy?"Sending...":"Send Request"}</button></form>}<p><a href="/">Admin Login</a></p></section></main>;
}
