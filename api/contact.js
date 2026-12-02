import nodemailer from "nodemailer";
import formidable from "formidable";
import fs from "fs";

const TO = process.env.TO_EMAIL || "miladmo68@gmail.com";
const FROM = process.env.SMTP_USER || "";
const REPLY_TO = process.env.REPLY_TO_EMAIL || "";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ message: "Method Not Allowed" });
    return;
  }

  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.error("SMTP is not configured");
    res.status(500).json({ message: "Email service is not configured." });
    return;
  }

  const port = Number(process.env.SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const form = formidable({
    multiples: false,
    maxFileSize: 10 * 1024 * 1024,
    allowEmptyFiles: true,
    minFileSize: 0,
  });

  try {
    const { fields, files } = await new Promise((resolve, reject) => {
      form.parse(req, (err, fields, files) => {
        if (err) reject(err);
        else resolve({ fields, files });
      });
    });

    const one = (v) => (Array.isArray(v) ? v[0] : v);
    const name = String(one(fields.name) || "").trim();
    const email = String(one(fields.email) || "").trim();
    const phone = String(one(fields.phone) || "N/A").trim();
    const category = String(one(fields.category) || "N/A").trim();
    const message = String(one(fields.message) || "").trim();

    if (!name || !email || !message) {
      res.status(400).json({ message: "Name, email and message are required." });
      return;
    }

    let attachments = [];
    const file = files.reference;
    if (
      file &&
      ((Array.isArray(file) && file[0]?.size > 0) ||
        (!Array.isArray(file) && file.size > 0))
    ) {
      const fobj = Array.isArray(file) ? file[0] : file;
      const content = fs.readFileSync(fobj.filepath);
      attachments.push({
        filename: fobj.originalFilename || "reference",
        content,
      });
    }

    const html = `
      <div style="font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;line-height:1.6;">
        <h2>New Custom Order / Contact</h2>
        <p><strong>Name:</strong> ${escapeHtml(name)}</p>
        <p><strong>Email:</strong> ${escapeHtml(email)}</p>
        <p><strong>Phone:</strong> ${escapeHtml(phone)}</p>
        <p><strong>Category:</strong> ${escapeHtml(category)}</p>
        <p><strong>Message:</strong><br/>${escapeHtml(message).replace(
          /\n/g,
          "<br/>"
        )}</p>
        <p style="color:#666;">Sent from Zarsa Gold website on Vercel.</p>
      </div>
    `;

    await transporter.sendMail({
      from: FROM,
      to: TO,
      replyTo: email || REPLY_TO || undefined,
      subject: `Zarsa Gold — New Inquiry from ${name || "Website"}`,
      html,
      attachments,
    });

    res.status(200).json({ message: "Thanks! Your message has been sent." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Email send failed" });
  }
}

function escapeHtml(str) {
  return String(str).replace(
    /[&<>"']/g,
    (s) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[s])
  );
}
