import { CONTACT, waMessage } from "@/lib/contact";

const whatsApp = `https://wa.me/${CONTACT.whatsApp}?text=${waMessage}`;

export default function Info() {
  return (
    <div className="wrap">
      <div className="sec pair">
        <section className="cant">
          <h2>When can&apos;t you take me?</h2>
          <ul>
            <li>You need to stay in your wheelchair during the ride.</li>
            <li>You need a ramp van, a stretcher, a hoist, or medical care on the way.</li>
            <li>You would be travelling without a caregiver.</li>
          </ul>
          <p>
            We drive ordinary cars and SUVs, and our drivers do not lift riders. Not sure?{" "}
            <a className="inline-link" href={whatsApp} target="_blank" rel="noopener">
              Message us on WhatsApp
            </a>
            .
          </p>
        </section>

        <section>
          <h2>How do I pay?</h2>
          <p>
            By CIBC transfer, before the ride. We send our bank details on WhatsApp once your ride is
            agreed. <span className="cash">No cash, ever.</span>
          </p>
          <details className="fold">
            <summary>Returns, waiting and cancelling</summary>
            <dl>
              <div>
                <dt>Returns</dt>
                <dd>Pay for both ways up front.</dd>
              </div>
              <div>
                <dt>Bank details</dt>
                <dd>
                  They only ever come from the WhatsApp number on this page. If anyone asks you for
                  cash, it is not our driver.
                </dd>
              </div>
              <div>
                <dt>Waiting</dt>
                <dd>
                  The first 30 minutes are free. After that it is $20 BBD an hour, agreed with you
                  before the ride.
                </dd>
              </div>
              <div>
                <dt>Cancelling</dt>
                <dd>
                  24 hours or more before pickup: a full refund. Less than 24 hours: half back. Not
                  there when we arrive: no refund.
                </dd>
              </div>
            </dl>
          </details>
        </section>
      </div>

      <section className="sec reach">
        <h2>Reach us</h2>
        <a className="tel" href={`tel:${CONTACT.phoneTel}`}>
          {CONTACT.phoneDisplay.replace(/^\+1 /, "")}
        </a>
        <p>{CONTACT.businessHours}</p>
        <p>We go anywhere on the island: the doctor, physio, shopping, church, the airport.</p>
        <p>Need a prescription collected? Arrange it on WhatsApp, for a small fee.</p>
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
