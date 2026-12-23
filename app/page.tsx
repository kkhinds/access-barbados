import Hero from "@/components/Hero";
import BookingForm from "@/components/BookingForm";
import FareBoard from "@/components/FareBoard";
import Info from "@/components/Info";
import Footer from "@/components/Footer";
import MobileActionBar from "@/components/MobileActionBar";
import { RideQuoteProvider } from "@/components/RideQuote";

export default function Page() {
  return (
    <>
      <Hero />
      <RideQuoteProvider>
        <main id="main">
          <BookingForm />
          <FareBoard />
          <Info />
        </main>
      </RideQuoteProvider>
      <Footer />
      <MobileActionBar />
    </>
  );
}
