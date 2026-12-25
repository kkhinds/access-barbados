import Image from "next/image";
import { CONTACT, waMessage } from "@/lib/contact";
import { boardRows } from "@/lib/fare";

const from = Math.min(...boardRows.map((r) => r.fare));

// Beside the logo on a wide screen, at the foot of the band on a phone.
const hours = (
  <>
    <p>Open {CONTACT.businessHours}</p>
    <p>
      Rides from ${from} one way.{" "}
      <a className="inline-link" href="#fares">
        See fares
      </a>
    </p>
  </>
);

export default function Hero() {
  return (
    <>
      {/* Pre-launch notice. Delete this block when the service goes live. */}
      <p className="soon" role="status">
        Coming soon. Bookings open shortly.
      </p>
      <header className="band on-navy">
        <div className="wrap">
          <div className="top">
            <p className="brand">
              {/* The badge art sits in a white rectangle, so it is clipped to its own circle. */}
              <Image src="/logo.png" alt="" width={297} height={211} priority />
              Access Barbados
            </p>
            <div className="hours-top">{hours}</div>
          </div>
          <div className="hero">
            <div className="hero-main">
              <h1>
                Call us.
                <br />
                We&apos;ll be there.
              </h1>
              <p className="lead">
                We take you door to door, anywhere in Barbados. Your driver loads your wheelchair
                and waits until you&apos;re safely inside.
              </p>
              <div className="actions">
                <a className="btn btn-call" href={`tel:${CONTACT.phoneTel}`}>
                  {CONTACT.phoneDisplay}
                </a>
                <a
                  className="btn btn-line"
                  href={`https://wa.me/${CONTACT.whatsApp}?text=${waMessage}`}
                  target="_blank"
                  rel="noopener"
                >
                  WhatsApp
                </a>
              </div>
            </div>
            <div className="can">
              <h2>
                We can <strong>only</strong> take you if:
              </h2>
              <ul>
                <li>you can move to a car seat with help</li>
                <li>your wheelchair or walker folds</li>
                <li>a caregiver rides with you</li>
              </ul>
              <p>
                If your answer is no to any of these, we&apos;re sorry, but{" "}
                <strong>we&apos;re not able to help you</strong>.
              </p>
            </div>
            <div className="hours-low">{hours}</div>
          </div>
        </div>
      </header>
    </>
  );
}
