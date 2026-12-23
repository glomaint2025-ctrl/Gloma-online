import Nav from "@/components/layout/Nav";
import Footer from "@/components/layout/Footer";
import Hero from "@/components/sections/Hero";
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
import "@/styles/landing.css";
import { site } from "@/config/site";

export default function Home() {
  return (
    <>
      {/* React hoists these into <head>; only the landing page needs the hero posters */}
      <link rel="preload" as="image" href={site.hero.video.posterPortrait} media="(max-aspect-ratio: 4/5)" fetchPriority="high" />
      <link rel="preload" as="image" href={site.hero.video.poster} imageSrcSet={`${site.hero.video.poster} 1920w, ${site.hero.video.poster2160} 3840w`} imageSizes="100vw" media="(min-aspect-ratio: 4/5)" fetchPriority="high" />
      <Nav />
      <main id="main">
        <Hero />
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
