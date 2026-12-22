import { Home } from "@/home/Home";
import { address, name, promise } from "./about";

const facts = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name,
  url: address,
  description: promise,
  applicationCategory: "DesignApplication",
  operatingSystem: "Any",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json">{JSON.stringify(facts)}</script>
      <Home />
    </>
  );
}
