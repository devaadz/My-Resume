import nodemailer from "nodemailer";

function escapeHtml(str = "") {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({ success: false, error: "Method not allowed" });
    }

    let body = req.body;
    if (typeof body === "string") {
        try {
            body = JSON.parse(body);
        } catch {
            return res.status(400).json({ success: false, error: "Invalid JSON payload" });
        }
    }

    const name = (body?.name || "").trim();
    const email = (body?.email || "").trim();
    const message = (body?.message || "").trim();

    if (!name || !email || !message) {
        return res.status(400).json({ success: false, error: "Missing fields" });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.status(400).json({ success: false, error: "Invalid email format" });
    }

    if (!process.env.MY_GMAIL || !process.env.MY_GMAIL_APP_PASSWORD) {
        console.error("EMAIL ERROR: Missing MY_GMAIL or MY_GMAIL_APP_PASSWORD environment variables");
        return res.status(500).json({ success: false, error: "Email service not configured" });
    }

    try {
        const transporter = nodemailer.createTransport({
            service: "gmail",
            auth: {
                user: process.env.MY_GMAIL,
                pass: process.env.MY_GMAIL_APP_PASSWORD
            }
        });

        const safeName = escapeHtml(name);
        const safeEmail = escapeHtml(email);
        const safeMessage = escapeHtml(message).replace(/\r?\n/g, "<br>");

        await transporter.sendMail({
            from: `"Portfolio Contact" <${process.env.MY_GMAIL}>`,
            replyTo: `"${name.replace(/[\r\n"]/g, "")}" <${email}>`,
            to: process.env.MY_GMAIL,
            subject: `Pesan Baru dari Portofolio (${name.replace(/[\r\n]/g, " ")})`,
            html: `
                <h3>Nama: ${safeName}</h3>
                <h4>Email: ${safeEmail}</h4>
                <p>${safeMessage}</p>
            `
        });

        return res.status(200).json({ success: true });
    } catch (err) {
        console.error("EMAIL ERROR:", err);
        return res.status(500).json({ success: false, error: "Email failed" });
    }
}
