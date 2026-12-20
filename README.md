# RJ INDOOR Booking Manager

Mobile-first React + Firebase booking manager for one indoor cricket net.

## Current app features
- Admin sign-in UI (Firebase Email/Password provider)
- Live Firestore booking list
- New booking with customer, date, time, booking source and custom price
- Discount, advance and auto-calculated balance
- Basic overlapping-time check
- Dashboard and basic totals

## Before using with real customers
This is a starter implementation, not yet a production deployment.
1. Create Firebase Authentication users for the three admins with secure individual passwords.
2. Login identifier convention in this starter: username is converted to `username@rjindoor.local`. Create Firebase Auth accounts with those exact email aliases (for example `hansaja@rjindoor.local`) using a trusted admin workflow. Firebase Console may reject non-routable email aliases; if so, use real email addresses or implement a secure server-side username lookup. Do not store passwords in this repository.
3. For each admin UID, create `admins/{uid}` in Firestore using a trusted Admin SDK environment. Do not let users create their own admin document.
4. Publish `firestore.rules` in Firebase Console.
5. Configure Firebase authorized domains for the deployed HTTPS domain.
6. Deploy the Vite `dist` folder to Firebase Hosting or another HTTPS host.
7. Test concurrent bookings: the overlap check in this starter is client-side only; production must enforce slot conflicts transactionally or in a trusted backend.
8. Add proper audit logs, payment records, validation, backups, and production-grade security review before business use.

Never use the old shared PIN `1234`. Never put Firebase service-account keys in this repository.

## RJ INDOOR operating requirements
- Opening hours: 24 hours, every day.
- Booking duration: customer-selected start and end times.
- Payment collection: onsite; advance is optional.
- Currency: Sri Lankan Rupees (LKR).
- Administrator access: three separate Firebase Authentication accounts, each with an `admins/{uid}` document provisioned by a trusted administrator.

## Production work still required
The current app is an initial admin booking interface, not the complete requested system. Online customer requests, staff and expense management, customer history, full daily/monthly reports, WhatsApp Business API automation, and server-enforced concurrent booking protection are not implemented yet. Do not treat a client-side time-overlap check as a guarantee against simultaneous bookings. Before accepting public bookings, implement a restricted request collection and trusted backend validation, then test Firestore rules and deployment.
