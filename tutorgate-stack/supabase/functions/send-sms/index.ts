// @ts-nocheck
 import { Webhook } from "npm:standardwebhooks@1.0.0";

Deno.serve(async (req) => {
  try {
    const secret = Deno.env.get("SEND_SMS_HOOK_SECRET")!.replace("v1,whsec_", "");
    const { user, sms } = new Webhook(secret).verify(
      await req.text(), Object.fromEntries(req.headers),
    ) as { user: { phone: string }; sms: { otp: string } };

    const res = await fetch("https://api.textbee.dev/api/v1/gateway/send-sms", {
      method: "POST",
      headers: {
        "x-api-key": Deno.env.get("TEXTBEE_API_KEY")!,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        recipients: ["+" + user.phone.replace("+", "")],
        message: `Your TutorGate code is ${sms.otp}`,
      }),
    });
    if (!res.ok) throw new Error(await res.text());
    return Response.json({});
  } catch (e) {
    console.error(e);
    return Response.json(
      { error: { http_code: 500, message: "Could not send SMS" } },
      { status: 500 },
    );
  }
});