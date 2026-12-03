"use client";

import React, { useState } from "react";
import { Mail, MessageCircle, Send } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";

export default function ContactPage() {
  const { toast } = useApp();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send message");
      setSent(true);
      toast("Message sent successfully!", "success");
    } catch (err) {
      toast(
        err instanceof Error ? err.message : "Could not send message",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text)] flex items-center gap-2">
          <MessageCircle className="h-6 w-6 text-[#7657FF]" />
          Contact AiFORALL
        </h1>
        <p className="text-sm text-[var(--muted)] mt-1">
          Questions about tool verification, sponsorships, partnerships, or
          feedback? Send us a direct message.
        </p>
      </div>

      {sent ? (
        <div className="rounded-2xl border border-[#24C8B5]/40 bg-[var(--surface)] p-8 text-center space-y-3">
          <Mail className="h-8 w-8 text-[#24C8B5] mx-auto" />
          <h2 className="text-lg font-semibold text-[var(--text)]">
            Thank you for reaching out!
          </h2>
          <p className="text-sm text-[var(--muted)]">
            Your message has been logged for our team and we&apos;ll reply to{" "}
            {email}.
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setSent(false);
              setSubject("");
              setMessage("");
            }}
          >
            Send Another Message
          </Button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
                Name *
              </label>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
                Email *
              </label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
              Subject *
            </label>
            <Input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Listing update, partnership inquiry, or support"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text)] mb-1.5">
              Message *
            </label>
            <Textarea
              required
              minLength={10}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell us how we can help..."
            />
          </div>
          <Button type="submit" disabled={loading}>
            <Send className="h-4 w-4" />
            {loading ? "Sending..." : "Send Message"}
          </Button>
        </form>
      )}
    </div>
  );
}
