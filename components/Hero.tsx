import Image from "next/image";
import { CONTACT, waMessage } from "@/lib/contact";

export default function Hero() {
  return (
    <>
      {/* Pre-launch notice. Delete this block when the service goes live. */}
      <p className="soon" role="status">
        Coming soon. We&apos;re still getting set up. Bookings open shortly.
      </p>
      <header className="band on-navy">
        <div className="wrap">
          <div className="top">
            <p className="brand">
              {/* The badge art sits in a white rectangle, so it is clipped to its own circle. */}
              <Image src="/logo.png" alt="" width={297} height={211} priority />
              Access Barbados
            </p>
            <p className="hours-top">Open {CONTACT.businessHours}</p>
          </div>
          <div className="hero">
            <div className="hero-main">
              <h1>
                Call us.
                <br />
                We&apos;ll be there.
              </h1>
              <p className="lead">
                Door-to-door rides across Barbados. Your driver folds your wheelchair into the trunk
                and waits until you are safely inside.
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
              <h2>Can you take me? Yes, if</h2>
              <ul>
                <li>You can move to a car seat with help</li>
                <li>Your wheelchair or walker folds</li>
                <li>A caregiver rides with you</li>
              </ul>
            </div>
            <p className="hours-low">Open {CONTACT.businessHours}</p>
          </div>
        </div>
      </header>
    </>
  );
}
