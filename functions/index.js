const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp();
const db = getFirestore();
const REGION = "asia-south1";

async function requireAdmin(request) {
  if (!request.auth) throw new HttpsError("unauthenticated", "Please sign in.");
  const admin = await db.doc(`admins/${request.auth.uid}`).get();
  if (!admin.exists) throw new HttpsError("permission-denied", "Administrator access required.");
  return request.auth.uid;
}
function validDate(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y,m,d] = s.split("-").map(Number);
  const dt = new Date(y,m-1,d);
  return dt.getFullYear()===y && dt.getMonth()===m-1 && dt.getDate()===d;
}
function validTime(s) { return typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s); }
function validateBooking(b) {
  if (!b || typeof b.customer!=="string" || !b.customer.trim() || b.customer.trim().length>80 ||
      typeof b.phone!=="string" || !/^\+?[0-9 ()-]{7,20}$/.test(b.phone.trim()) ||
      !validDate(b.date) || !validTime(b.start) || !validTime(b.end) || b.end<=b.start) {
    throw new HttpsError("invalid-argument", "Check customer, phone, date and time.");
  }
  const price=Number(b.price), discount=Number(b.discount||0), advance=Number(b.advance||0);
  if (!Number.isFinite(price)||price<=0||!Number.isFinite(discount)||discount<0||discount>price||
      !Number.isFinite(advance)||advance<0||advance>price-discount) {
    throw new HttpsError("invalid-argument", "Invalid price, discount or advance.");
  }
}
async function assertNoOverlap(tx, date, start, end, excludeId) {
  // A per-date lock document makes concurrent transactions for the same day contend,
  // preventing two simultaneous requests from both observing an empty slot.
  const lockRef=db.collection("bookingLocks").doc(date);
  await tx.get(lockRef);
  const q=db.collection("bookings").where("date","==",date);
  const snap=await tx.get(q);
  const clash=snap.docs.some(d=>d.id!==excludeId && d.data().status!=="Cancelled" &&
    start<d.data().end && end>d.data().start);
  if (clash) throw new HttpsError("already-exists", "This time overlaps another active booking.");
  tx.set(lockRef,{updatedAt:FieldValue.serverTimestamp()},{merge:true});
}
exports.createBooking = onCall({region:REGION}, async (request) => {
  const uid=await requireAdmin(request);
  const b=request.data && request.data.booking;
  validateBooking(b);
  const ref=db.collection("bookings").doc();
  await db.runTransaction(async tx=>{
    await assertNoOverlap(tx,b.date,b.start,b.end);
    tx.create(ref,{...b,customer:b.customer.trim(),phone:b.phone.trim(),source:String(b.source||"Other"),
      price:Number(b.price),discount:Number(b.discount||0),advance:Number(b.advance||0),
      balance:Number(b.price)-Number(b.discount||0)-Number(b.advance||0),
      notes:String(b.notes||"").slice(0,500),status:"Confirmed",createdBy:uid,
      createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
  });
  return {bookingId:ref.id};
});
exports.updateBooking = onCall({region:REGION}, async (request) => {
  const uid=await requireAdmin(request);
  const {bookingId,updates}=request.data||{};
  if(typeof bookingId!=="string"||!updates||typeof updates!=="object") throw new HttpsError("invalid-argument","Invalid booking update.");
  const allowed=["customer","phone","date","start","end","advance","status"];
  if(Object.keys(updates).some(k=>!allowed.includes(k))) throw new HttpsError("invalid-argument","Unsupported booking field.");
  const ref=db.collection("bookings").doc(bookingId);
  await db.runTransaction(async tx=>{
    const snap=await tx.get(ref);
    if(!snap.exists) throw new HttpsError("not-found","Booking not found.");
    const current=snap.data(), next={...current,...updates};
    if(updates.status && updates.status!=="Cancelled" && updates.status!=="Confirmed") throw new HttpsError("invalid-argument","Invalid status.");
    if(updates.customer!==undefined && (typeof updates.customer!=="string"||!updates.customer.trim()||updates.customer.trim().length>80)) throw new HttpsError("invalid-argument","Invalid customer name.");
    if(updates.phone!==undefined && (typeof updates.phone!=="string"||!/^\+?[0-9 ()-]{7,20}$/.test(updates.phone.trim()))) throw new HttpsError("invalid-argument","Invalid phone number.");
    if(updates.advance!==undefined) {
      const due=Number(current.price||0)-Number(current.discount||0), adv=Number(updates.advance);
      if(!Number.isFinite(adv)||adv<0||adv>due) throw new HttpsError("invalid-argument","Invalid advance payment.");
      next.balance=due-adv;
    }
    if(next.status!=="Cancelled") {
      validateBooking({...next,price:Number(current.price),discount:Number(current.discount||0),advance:Number(next.advance||0)});
      await assertNoOverlap(tx,next.date,next.start,next.end,bookingId);
    }
    tx.update(ref,{...updates,...(next.balance!==undefined?{balance:next.balance}:{}),updatedAt:FieldValue.serverTimestamp(),updatedBy:uid});
  });
  return {success:true};
});
exports.acceptBookingRequest = onCall({region:REGION}, async (request) => {
  const uid=await requireAdmin(request);
  const {requestId,price}=request.data||{};
  if(typeof requestId!=="string"||!Number.isFinite(Number(price))||Number(price)<=0) throw new HttpsError("invalid-argument","Invalid request or price.");
  const requestRef=db.collection("bookingRequests").doc(requestId);
  const bookingRef=db.collection("bookings").doc();
  await db.runTransaction(async tx=>{
    const req=await tx.get(requestRef);
    if(!req.exists||req.data().status!=="Pending") throw new HttpsError("failed-precondition","This request is no longer pending.");
    const r=req.data();
    validateBooking({customer:r.customer,phone:r.phone,date:r.date,start:r.start,end:r.end,price:Number(price),discount:0,advance:0});
    await assertNoOverlap(tx,r.date,r.start,r.end);
    tx.create(bookingRef,{customer:r.customer.trim(),phone:r.phone.trim(),date:r.date,start:r.start,end:r.end,
      notes:String(r.notes||"").slice(0,500),source:"Online",price:Number(price),discount:0,advance:0,
      balance:Number(price),status:"Confirmed",createdBy:uid,createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
    tx.update(requestRef,{status:"Accepted",processedAt:FieldValue.serverTimestamp(),processedBy:uid});
  });
  return {bookingId:bookingRef.id};
});
