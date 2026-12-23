import Nav from "@/components/layout/Nav";
import Footer from "@/components/layout/Footer";
import Story from "@/components/sections/Story";
import Runway from "@/components/sections/Runway";
import Features from "@/components/sections/Features";
import ScrollStrip from "@/components/sections/ScrollStrip";
import SellerTools from "@/components/sections/SellerTools";
import Categories from "@/components/sections/Categories";
import HowItWorks from "@/components/sections/HowItWorks";
import Solutions from "@/components/sections/Solutions";
import Faq from "@/components/sections/Faq";
import FinalCta from "@/components/sections/FinalCta";
import MotionProvider from "@/components/motion/MotionProvider";

export default function Home() {
  return (
    <>
      <Nav />
      <main id="main">
        <Story />
        <Runway />
        <Features />
        <ScrollStrip />
        <SellerTools />
        <Categories />
        <HowItWorks />
        <Solutions />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
      <MotionProvider />
    </>
  );
}
