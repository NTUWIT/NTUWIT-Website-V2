import { Body, Button, Container, Head, Hr, Html, Img, Link, Preview, Section, Text } from "@react-email/components";

/**
 * Every Elevate email. Plain table layout, system fonts, no canvas or
 * animation, colours chosen to read in light and dark clients.
 */
export type NudgeProps = {
  subject: string;
  line: string;
  sprite: { src?: string; alt: string };
  next: { title: string; minutes: number; url: string } | null;
  links: { unsubscribe: string; gentle: string; cheeky: string; off: string };
};

const ink = "#111111";
const muted = "#6b6b6b";

export default function Nudge({ subject, line, sprite, next, links }: NudgeProps) {
  return (
    <Html lang="en">
      <Head>
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
      </Head>
      <Preview>{line}</Preview>
      <Body style={{ backgroundColor: "#ffffff", fontFamily: "-apple-system, Segoe UI, Helvetica, Arial, sans-serif", margin: 0, padding: "24px 0" }}>
        <Container style={{ maxWidth: 480, padding: "0 20px" }}>
          <Text style={{ fontSize: 13, fontWeight: 600, color: ink, margin: "0 0 24px" }}>WIT Elevate</Text>
          {sprite.src
            ? <Img src={sprite.src} width="96" height="96" alt={sprite.alt} style={{ display: "block", marginBottom: 16 }} />
            : <Text style={{ fontSize: 13, fontStyle: "italic", color: muted, margin: "0 0 16px" }}>[{sprite.alt}]</Text>}
          <Text style={{ fontSize: 22, lineHeight: "28px", color: ink, margin: "0 0 12px" }}>{subject}</Text>
          <Text style={{ fontSize: 16, lineHeight: "24px", color: ink, margin: "0 0 24px" }}>{line}</Text>
          {next && (
            <Section style={{ marginBottom: 32 }}>
              <Text style={{ fontSize: 14, color: muted, margin: "0 0 8px" }}>Next: {next.title}, about {next.minutes} minutes</Text>
              <Button href={next.url} style={{ backgroundColor: ink, color: "#ffffff", fontSize: 14, fontWeight: 600, padding: "12px 18px", borderRadius: 6 }}>
                Start {next.title}
              </Button>
            </Section>
          )}
          <Hr style={{ borderColor: "#e5e5e5", margin: "24px 0 12px" }} />
          <Text style={{ fontSize: 12, lineHeight: "18px", color: muted, margin: 0 }}>
            Tone: <Link href={links.gentle} style={{ color: muted }}>Gentle</Link> · <Link href={links.cheeky} style={{ color: muted }}>Cheeky</Link> · <Link href={links.off} style={{ color: muted }}>Off</Link>
            <br />
            <Link href={links.unsubscribe} style={{ color: muted }}>Unsubscribe</Link>
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
