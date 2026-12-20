import Image from "next/image";
import { ArrowUpRight, CheckCheck, MessageCircle } from "lucide-react";
import styles from "./page.module.css";

const title = "Meno AI | Dental questions on WhatsApp";
const description = "Ask a dental question in English or Kiswahili, find out about MenoDAO membership or get help booking a visit in Kenya.";
const url = "https://menodao.org/meno-ai";

export const metadata = {
  title: { absolute: title },
  description,
  robots: { index: true, follow: true },
  alternates: { canonical: url },
  openGraph: { title, description, url },
  twitter: { title, description, card: "summary" },
};

export default function MenoAI() {
  return (
    <main className={styles.page}>
      <div className={styles.copy}>
        <div className={styles.brand}>
          <Image src="/logo.png" width={40} height={40} alt="" />
          MenoDAO
        </div>
        <section>
          <h1>Ask <span>Meno AI</span></h1>
          <p>Got a dental question? Chat in English or Kiswahili on WhatsApp. You can also get help booking a visit or exploring MenoDAO membership.</p>
          <a href="https://wa.me/254765440035">
            <MessageCircle aria-hidden size={22} />
            Try Meno AI on WhatsApp
            <ArrowUpRight aria-hidden size={20} />
          </a>
          <small>No membership needed.</small>
        </section>
        <footer>Meno AI offers general information. A dentist can diagnose and treat you.</footer>
      </div>
      <figure className={styles.photo}>
        <Image src="/gallery/image-11.jpg" alt="Smiling dental professional in a blue surgical cap" fill priority sizes="(max-width: 800px) 100vw, 48vw" />
        <figcaption aria-label="Example conversation">
          <p lang="sw">Naweza kupata daktari wa meno karibu nami? <CheckCheck aria-hidden size={18} /></p>
          <p lang="sw"><strong>Meno AI</strong>Uko mji gani au eneo gani?</p>
        </figcaption>
      </figure>
    </main>
  );
}
