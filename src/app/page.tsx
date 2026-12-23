import { LogoDropProvider } from "@/components/site/LogoDrop"
import { Nav } from "@/components/site/Nav"
import { Close, Footer, Inside, Questions, Who } from "@/components/site/Sections"
import { Story } from "@/components/site/Story"

/** The product site. The software itself lives at /studio. */
export default function Home() {
  return (
    <LogoDropProvider>
      <Nav />
      <main className="overflow-x-clip bg-white text-black">
        <Story />
        <Inside />
        <Who />
        <Questions />
        <Close />
      </main>
      <Footer />
    </LogoDropProvider>
  )
}
