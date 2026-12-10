// SMSProvider interface + adapters. Wire the active adapter via SMS_PROVIDER.
// Email (verification + transactional) goes through Resend, not these adapters.

export interface SmsProvider {
  send(to: string, message: string): Promise<void>;
}

class TermiiProvider implements SmsProvider {
  constructor(private key: string, private senderId: string) {}
  async send(to: string, message: string) {
    const res = await fetch("https://api.ng.termii.com/api/sms/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ api_key: this.key, to, from: this.senderId, sms: message, type: "plain", channel: "dnd" }),
    });
    if (!res.ok) throw new Error(`Termii SMS failed: ${res.status}`);
  }
}

class TwilioProvider implements SmsProvider {
  constructor(private sid: string, private token: string, private from: string) {}
  async send(to: string, message: string) {
    const auth = Buffer.from(`${this.sid}:${this.token}`).toString("base64");
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${this.sid}/Messages.json`, {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ To: to, From: this.from, Body: message }),
    });
    if (!res.ok) throw new Error(`Twilio SMS failed: ${res.status}`);
  }
}

export function getSmsProvider(): SmsProvider {
  switch (process.env.SMS_PROVIDER) {
    case "termii":
      return new TermiiProvider(process.env.TERMII_API_KEY!, process.env.SMS_SENDER_ID!);
    case "twilio":
      return new TwilioProvider(process.env.TWILIO_SID!, process.env.TWILIO_TOKEN!, process.env.TWILIO_FROM!);
    default:
      throw new Error("SMS_PROVIDER not configured");
  }
}

export async function sendEmailOtp(to: string, code: string, purpose: "school_email" | "signup") {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.MAIL_FROM ?? "TutorGate <verify@tutorgate.app>",
      to,
      subject: `Your TutorGate ${purpose === "school_email" ? "school email" : "verification"} code`,
      text: `Your code is ${code}. It expires in 10 minutes. If you did not request it, ignore this email.`,
    }),
  });
  if (!res.ok) throw new Error(`Resend email failed: ${res.status}`);
}