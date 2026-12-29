import { useSiteData } from '../context/SiteContext';

export function TermsPage() {
  const { siteData } = useSiteData();
  const contact = siteData?.settings?.contact || {};

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold text-slate-900 sm:text-4xl">Booking Rules & Terms</h1>
      <div className="mt-8 space-y-6 rounded-3xl border border-slate-200 bg-white p-8 text-sm leading-relaxed text-slate-700">
        <section>
          <h2 className="text-base font-bold text-slate-900">1. Booking Confirmation</h2>
          <p className="mt-1">
            Every online booking starts as Pending. Our Rishikesh team checks availability and confirms via WhatsApp or
            call before any payment is requested.
          </p>
        </section>
        <section>
          <h2 className="text-base font-bold text-slate-900">2. Prices & Safe UPI Payment</h2>
          <p className="mt-1">
            Pay only to the official UPI ID or QR code shared by our verified desk after confirmation, then submit your
            UTR reference number. We never ask for your UPI PIN or OTP.
          </p>
        </section>
        <section>
          <h2 className="text-base font-bold text-slate-900">3. Cancellation & Refund</h2>
          <p className="mt-1">
            Cancellation terms depend on activity, season, and transport/hotel partner schedule. Requests must be made
            via our official phone or WhatsApp desk before departure. Approved refunds are processed to the original
            payment channel within 5 to 7 working days after deducting verified supplier or permit charges.
          </p>
        </section>
        <section>
          <h2 className="text-base font-bold text-slate-900">4. Safety & Weather Guidelines</h2>
          <p className="mt-1">
            Participants in Rafting, Bungee Jumping, and mountain rides must follow certified operator briefings, wear
            safety gear, disclose medical conditions honestly, and carry original government photo ID. Itineraries may
            be rescheduled or modified due to weather, Ganga water levels, or highway directives.
          </p>
        </section>
        <section>
          <h2 className="text-base font-bold text-slate-900">5. Our Office</h2>
          <p className="mt-1">
            Riddhi Siddhi Yatra Club (Prem Sagar Kushwaha) · {contact.address} · Phone: {contact.phone} · WhatsApp:{' '}
            {contact.whatsapp}
          </p>
        </section>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  const { siteData } = useSiteData();
  const contact = siteData?.settings?.contact || {};

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold text-slate-900 sm:text-4xl">Privacy Policy</h1>
      <div className="mt-8 space-y-6 rounded-3xl border border-slate-200 bg-white p-8 text-sm leading-relaxed text-slate-700">
        <section>
          <h2 className="text-base font-bold text-slate-900">1. What Details We Ask</h2>
          <p className="mt-1">
            No login is required to browse or book. Online booking asks only for your name, mobile number, travel date,
            selected service, number of people, and optional message — no online document upload is required.
          </p>
        </section>
        <section>
          <h2 className="text-base font-bold text-slate-900">2. Safe Payments</h2>
          <p className="mt-1">
            We never ask for your UPI PIN, OTP, bank password, or card CVV. We only record payment confirmation details
            when verified by our desk.
          </p>
        </section>
        <section>
          <h2 className="text-base font-bold text-slate-900">3. Private Booking Details</h2>
          <p className="mt-1">
            Your mobile number and booking details are visible only to the authorized Rishikesh office desk. Tracking a
            booking requires your registered mobile number along with your Booking ID or travel date.
          </p>
        </section>
        <section>
          <h2 className="text-base font-bold text-slate-900">4. Need Help?</h2>
          <p className="mt-1">
            Contact {contact.phone} or email {contact.email}.
          </p>
        </section>
      </div>
    </div>
  );
}
