import { CONTACT, waMessage } from "@/lib/contact";

/** Fixed bottom bar on phones and tablets: call, WhatsApp or book without scrolling. */
export default function MobileActionBar() {
  return (
    <nav className="bar on-navy" aria-label="Quick actions">
      <a href={`tel:${CONTACT.phoneTel}`}>Call</a>
      <a href={`https://wa.me/${CONTACT.whatsApp}?text=${waMessage}`} target="_blank" rel="noopener">
        WhatsApp
      </a>
      <a href="#book">Book</a>
    </nav>
  );
}
