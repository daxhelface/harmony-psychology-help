const pages = [
  {
    path: "",
    title: "Sikio-Chart | Private Healthcare Support",
    description:
      "Connect with healthcare professionals, explore emotional wellbeing support, and contact Sikio-Chart directly. Secure, human-centered care starts here.",
    content: `
      <section class="hero" aria-labelledby="home-title">
        <div class="hero-copy">
          <p class="eyebrow"><span class="eyebrow-mark" aria-hidden="true"></span> Care that listens</p>
          <h1 id="home-title">A more human way to find support.</h1>
          <p class="hero-lede">Sikio-Chart brings people and healthcare professionals together through thoughtful guidance and private communication.</p>
          <div class="hero-actions">
            <a class="button button-primary" href="#contact-options" aria-label="See ways to contact the Sikio-Chart team">
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.2 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.11L8.1 9.9a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.84.58 2.8.7A2 2 0 0 1 22 16.92Z"/></svg>
              Talk to our team
            </a>
            <a class="button button-secondary" href="mailto:sadicksuma820@gmail.com" aria-label="Email the Sikio-Chart team">
              <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
              Email our team
            </a>
            <a class="button button-secondary" href="/about/">Discover Sikio-Chart</a>
          </div>
          <p class="hero-note">No patient account is needed to call us for help getting started.</p>
        </div>
        <div class="hero-art" aria-label="Sikio-Chart care and communication">
          <div class="hero-orbit orbit-one"></div>
          <div class="hero-orbit orbit-two"></div>
          <div class="hero-logo-card">
            <img src="/assets/images/icon.png" alt="Sikio-Chart logo" width="168" height="168" fetchpriority="high" />
          </div>
          <div class="floating-note note-secure"><span class="note-icon" aria-hidden="true">✓</span><span><b>Private conversations</b><small>Designed with privacy in mind</small></span></div>
          <div class="floating-note note-care"><span class="note-icon" aria-hidden="true">♡</span><span><b>Support that listens</b><small>Care, guidance and connection</small></span></div>
        </div>
      </section>

      <section class="section services" aria-labelledby="services-title">
        <div class="section-heading">
          <p class="eyebrow">How we can help</p>
          <h2 id="services-title">Support for the whole person</h2>
          <p>Find practical tools and a human connection when you are ready to take the next step.</p>
        </div>
        <div class="service-grid">
          <article class="service-card">
            <span class="service-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/></svg></span>
            <h3>Emotional wellbeing</h3>
            <p>Explore supportive advice and reflection tools to help you care for your emotional wellbeing.</p>
          </article>
          <article class="service-card">
            <span class="service-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z"/></svg></span>
            <h3>Private communication</h3>
            <p>Connect with healthcare professionals through secure messaging built to protect message contents.</p>
          </article>
          <article class="service-card">
            <span class="service-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></svg></span>
            <h3>Privacy by design</h3>
            <p>We use account controls and end-to-end encryption for doctor-patient chat, while protecting related account and delivery metadata.</p>
          </article>
        </div>
      </section>

      <section class="section how-it-works" aria-labelledby="how-title">
        <div class="section-heading">
          <p class="eyebrow">A simple first step</p>
          <h2 id="how-title">Start with a conversation</h2>
        </div>
        <div class="steps">
          <div class="step"><span>01</span><div><h3>Reach out</h3><p>Call our team for guidance on getting started. You do not need to create a patient account to contact us.</p></div></div>
          <div class="step"><span>02</span><div><h3>Find the right support</h3><p>Learn about the available wellbeing resources and healthcare professional support.</p></div></div>
          <div class="step"><span>03</span><div><h3>Continue securely</h3><p>When using secure messaging, keep your account credentials and encryption recovery key private.</p></div></div>
        </div>
        <div class="contact-actions" id="contact-options" aria-label="Contact Sikio-Chart">
          <a class="contact-action" href="tel:+255786267724">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.2 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.11L8.1 9.9a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.9.34 1.84.58 2.8.7A2 2 0 0 1 22 16.92Z"/></svg>
            Call +255 786 267 724
          </a>
          <a class="contact-action" href="mailto:sadicksuma820@gmail.com">
            <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
            Email our team
          </a>
        </div>
      </section>

      <section class="about-strip" aria-labelledby="about-title">
        <div>
          <p class="eyebrow">About Sikio-Chart</p>
          <h2 id="about-title">A platform built around listening.</h2>
          <p>Founded by Sadick Selewani, Sikio-Chart works to make thoughtful wellbeing guidance and secure communication easier to reach. Technology is led by CTO Kelvin Elface Ngowo.</p>
          <a class="text-link" href="/about/">Learn about our mission <span aria-hidden="true">→</span></a>
        </div>
        <img src="/assets/images/icon.png" alt="" width="128" height="128" loading="lazy" />
      </section>
    `,
  },
  {
    path: "about",
    title: "About Sikio-Chart | Our Mission and Vision",
    description:
      "Learn how Sikio-Chart connects people with healthcare professionals through wellbeing resources and privacy-minded communication.",
    content: `
      <section class="page-hero">
        <p class="eyebrow">About us</p>
        <h1>Listening is where support begins.</h1>
        <p>Sikio-Chart is a healthcare communication and wellbeing platform designed to help people find guidance and connect with healthcare professionals.</p>
      </section>
      <article class="prose">
        <h2>Our mission</h2>
        <p>Our mission is to make supportive conversations and practical wellbeing resources easier to access. We want people to feel heard, respected and better equipped to take the next step for their wellbeing.</p>
        <h2>Our vision</h2>
        <p>We envision a more connected experience where people can discover useful support and communicate with healthcare professionals in a thoughtful, privacy-aware way.</p>
        <h2>How Sikio-Chart works</h2>
        <p>The platform brings together wellbeing guidance, self-reflection tools and secure doctor-patient messaging. The app can help connect patients with doctors based on country. To ask how to get started, contact our team directly; calling does not require a patient account.</p>
        <h2>Privacy and secure communication</h2>
        <p>Doctor-patient message contents are encrypted on the sending device before they are stored. Some information needed to operate the service, such as account identifiers and message delivery metadata, is still processed. Read our <a href="/privacy-policy/">Privacy Policy</a> for details and use your encryption recovery key carefully.</p>
        <h2>Our leadership</h2>
        <div class="team-grid">
          <section class="team-card" aria-labelledby="sadick-name">
            <h3 id="sadick-name">Sadick Selewani</h3>
            <p class="team-role">CEO &amp; Visionary Founder</p>
            <p>Founder and Chief Executive Officer of Sikio-Chart.</p>
          </section>
          <section class="team-card" aria-labelledby="kelvin-name">
            <h3 id="kelvin-name">Kelvin Elface Ngowo</h3>
            <p class="team-role">Chief Technology Officer</p>
            <p>CTO of Sikio-Chart and CEO of <a href="https://handpdf.com" target="_blank" rel="noopener noreferrer">HandPDF.com</a>.</p>
          </section>
        </div>
        <div class="callout"><strong>Important:</strong> Sikio-Chart is not an emergency service and does not replace professional medical assessment or treatment.</div>
        <a class="button button-primary" href="tel:+255786267724">Contact our team</a>
      </article>
    `,
  },
  {
    path: "privacy-policy",
    title: "Privacy Policy | Sikio-Chart",
    description:
      "Read how Sikio-Chart handles account, profile and communication data, uses end-to-end encryption, and supports privacy requests.",
    content: `
      <section class="page-hero">
        <p class="eyebrow">Your information</p>
        <h1>Privacy Policy</h1>
        <p>Last updated: December 22, 2026. This notice describes information processed by Sikio-Chart's app and doctor portal.</p>
      </section>
      <article class="prose">
        <h2>Information we process</h2>
        <p>Depending on how you use Sikio-Chart, information may include account email and authentication details; profile name, country, age or interests; doctor specialty and practice description; and messages, timestamps, sender/receiver identifiers and conversation delivery status. We do not ask patients to provide a patient account to call our team from this website.</p>
        <h2>How information is used</h2>
        <p>Information is used to authenticate accounts, maintain profiles, match patients with available doctors by country, deliver messages, support account recovery and keep the service working. The app and portal use Supabase for authentication, database and storage services.</p>
        <h2>Encryption and security</h2>
        <p>Doctor-patient message contents are encrypted on the sender's device using the chat encryption keys before message content is saved. The service still processes some metadata, including account identifiers, public keys, timestamps and delivery status. Encryption does not protect information after it is displayed on an unlocked device. Keep your password and recovery key private; Sikio-Chart cannot restore a lost recovery key.</p>
        <p>We use access controls and encrypted connections where supported by the service. No online service can guarantee absolute security. This policy does not claim certification under HIPAA, GDPR or other standards.</p>
        <h2>Retention and deletion</h2>
        <p>Information is kept while needed to provide and secure the service. This repository does not configure a fixed automatic retention period for account or conversation records. You may request access, correction or deletion by contacting us. Some records may need to be retained where required by law or for security; deletion from backups may take additional time.</p>
        <h2>Your privacy choices</h2>
        <p>You may ask to access, correct or delete personal information, or ask questions about how it is handled. We may need to verify your identity before acting on a request. Contact us using the details below.</p>
        <h2>Sharing and service providers</h2>
        <p>Information is processed by the infrastructure providers needed to operate the service, including Supabase. It is not sold by this website. Information may also be disclosed if legally required or necessary to protect the service and its users.</p>
        <h2>Children and sensitive information</h2>
        <p>The service is not designed for emergency care. Do not use messaging for urgent medical emergencies. Avoid sharing information that is not needed for your support request.</p>
        <h2>Contact about privacy</h2>
        <p>For privacy questions or requests, contact the Sikio-Chart team:</p>
        <ul><li>Email: <a href="mailto:sadicksuma820@gmail.com">sadicksuma820@gmail.com</a></li><li>Phone: <a href="tel:+255786267724">+255 786 267 724</a></li></ul>
        <div class="callout">We may update this policy as the service changes. The date at the top indicates the latest revision.</div>
      </article>
    `,
  },
  {
    path: "terms",
    title: "Terms of Service | Sikio-Chart",
    description:
      "Review Sikio-Chart's terms for acceptable use, patient and doctor responsibilities, medical limitations, security and account termination.",
    content: `
      <section class="page-hero">
        <p class="eyebrow">Using the platform</p>
        <h1>Terms of Service</h1>
        <p>Last updated: December 22, 2026. These terms explain the responsibilities that apply when using Sikio-Chart.</p>
      </section>
      <article class="prose">
        <h2>What Sikio-Chart provides</h2>
        <p>Sikio-Chart offers wellbeing resources and communication tools that can help people connect with healthcare professionals. The platform is not an emergency service, hospital, or substitute for in-person care.</p>
        <h2>Acceptable use</h2>
        <ul><li>Use the service lawfully and respectfully.</li><li>Do not impersonate another person, interfere with service security, or access accounts or information without permission.</li><li>Do not send harmful, abusive, fraudulent or unlawful content.</li><li>Share only information relevant to your request and do not use the platform to distribute malware or spam.</li></ul>
        <h2>Patient responsibilities</h2>
        <p>Provide accurate information when using the service, communicate respectfully, and protect any account credentials or encryption recovery keys you use. Calling our team from the website does not require a patient account. Secure in-app messaging may require an existing app account.</p>
        <h2>Doctor responsibilities</h2>
        <p>Doctors are responsible for maintaining accurate professional information, protecting their credentials and encryption keys, respecting patient privacy, and communicating within their professional competence. Doctor account registration does not independently verify qualifications. Doctors must follow applicable laws and professional standards.</p>
        <h2>Medical limitations and emergencies</h2>
        <p>Information and communication through Sikio-Chart are not a diagnosis or guarantee of treatment. Do not rely on the platform for emergencies. If you may be in immediate danger or need urgent medical attention, contact local emergency services or go to the nearest emergency facility.</p>
        <h2>Privacy and security</h2>
        <p>Your use of the service is also governed by our <a href="/privacy-policy/">Privacy Policy</a>. Keep passwords and recovery keys secure. Message contents are encrypted before storage, but account and delivery metadata may be processed to operate the service.</p>
        <h2>Availability, suspension and termination</h2>
        <p>We may update, restrict or suspend access when needed to protect users, investigate misuse, comply with law, or maintain the service. You may stop using the service at any time and contact us about account or data requests. We will not remove existing doctor accounts solely because this website is updated.</p>
        <h2>Contact</h2>
        <p>Questions about these terms? Email <a href="mailto:sadicksuma820@gmail.com">sadicksuma820@gmail.com</a> or call <a href="tel:+255786267724">+255 786 267 724</a>.</p>
        <div class="callout"><strong>Service limitation:</strong> Use professional medical judgement and seek in-person care when needed. Sikio-Chart does not guarantee uninterrupted availability or a particular health outcome.</div>
      </article>
    `,
  },
];

module.exports = { pages };
