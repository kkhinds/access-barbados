import { CONTACT, waMessage } from "@/lib/contact";

const whatsApp = `https://wa.me/${CONTACT.whatsApp}?text=${waMessage}`;

export default function Info() {
  return (
    <div className="wrap">
      <div className="sec pair">
        <section className="cant">
          <h2>We can&apos;t take you if:</h2>
          <ul>
            <li>you need to stay in your wheelchair during the ride</li>
            <li>you need a van with a ramp, a stretcher, a hoist or medical care on the way</li>
            <li>you don&apos;t have a caregiver to ride with you</li>
          </ul>
          <p>
            We drive ordinary cars and SUVs, and our drivers can&apos;t lift passengers. Not sure?{" "}
            <a className="inline-link" href={whatsApp} target="_blank" rel="noopener">
              Message us on WhatsApp
            </a>
            .
          </p>
        </section>

        <section>
          <h2>How to pay</h2>
          <p>
            You pay by bank transfer before the ride. Once your ride is agreed, we&apos;ll
            send our bank details on WhatsApp.{" "}
            <span className="cash">We never take cash.</span>
          </p>
          <details className="fold">
            <summary>Returns, waiting and cancelling</summary>
            <dl>
              <div>
                <dt>Returns</dt>
                <dd>You pay for both ways before the first ride.</dd>
              </div>
              <div>
                <dt>Bank details</dt>
                <dd>
                  We only ever send them from the WhatsApp number on this page. If anyone asks you
                  for cash, they&apos;re not one of our drivers.
                </dd>
              </div>
              <div>
                <dt>Waiting</dt>
                <dd>
                  The first 30 minutes are free. After that, waiting costs $20 BBD an hour.
                  We&apos;ll agree this with you before the ride.
                </dd>
              </div>
              <div>
                <dt>Cancelling</dt>
                <dd>
                  If you cancel 24 hours or more before pickup, you get a full refund. With less
                  notice than that, you get half back. If you&apos;re not there when we arrive, we
                  can&apos;t give a refund.
                </dd>
              </div>
            </dl>
          </details>
        </section>
      </div>

      <section className="sec reach">
        <h2>Get in touch</h2>
        <a className="tel" href={`tel:${CONTACT.phoneTel}`}>
          {CONTACT.phoneDisplay.replace(/^\+1 /, "")}
        </a>
        <p>{CONTACT.businessHours}</p>
        <p>We go anywhere on the island: to the doctor, physio, the shops, church or the airport.</p>
        <p>Need a prescription collected? Message us on WhatsApp and we can pick it up for a small fee.</p>
        <div className="reach-links">
          <a href={whatsApp} target="_blank" rel="noopener">
            WhatsApp us
          </a>
          <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
        </div>
      </section>
    </div>
  );
}
