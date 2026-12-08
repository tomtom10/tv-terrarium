"use client";

import React from "react";
import { useCart } from "@/context/CartContext";
import { ADD_ONS } from "@/data/products";
import { X, Mail, Tv } from "lucide-react";

/**
 * Online checkout is switched off for now. Instead of taking payment, this window lists the
 * cart and opens an email to support@tvterrarium.com with it filled in, so an order request
 * or question reaches Tom directly. No card details are collected anywhere on the site.
 */
export const SUPPORT_EMAIL = "support@tvterrarium.com";

export function CheckoutModal() {
  const { isCheckoutOpen, setIsCheckoutOpen, items, subtotal } = useCart();

  if (!isCheckoutOpen) return null;

  const lines = items.map((item) => {
    const addOns = item.selectedAddOns
      .map((id) => ADD_ONS.find((a) => a.id === id)?.name)
      .filter(Boolean)
      .join(", ");
    const plaque = item.customPlaqueText ? ` (plaque: "${item.customPlaqueText}")` : "";
    return `- ${item.quantity} x ${item.product.name}${addOns ? ` + ${addOns}` : ""}${plaque}`;
  });

  const body = [
    "Hi! I'd like to order or ask about:",
    "",
    ...(lines.length ? lines : ["(tell us which terrarium you're interested in)"]),
    "",
    "Shipping to (city, state, ZIP):",
    "",
    "Questions:",
    "",
  ].join("\n");
  const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("TV Terrarium order request")}&body=${encodeURIComponent(body)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-lg bg-[#0f140f] border-2 border-emerald-500/40 rounded-3xl p-6 sm:p-8 shadow-[0_0_60px_rgba(0,0,0,0.95),0_0_40px_rgba(34,197,94,0.25)] text-left my-6 text-white">
        <button
          onClick={() => setIsCheckoutOpen(false)}
          className="absolute top-5 right-5 p-2 rounded-full bg-stone-900 text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer border border-stone-700"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 mb-1">
          <Tv className="w-5 h-5 text-emerald-400" />
          <h3 className="text-xl font-bold font-mono uppercase tracking-wider">Order by Email</h3>
        </div>
        <p className="text-sm text-stone-300 leading-relaxed">
          Online checkout isn&apos;t open yet. To order, or to ask anything about a terrarium, email us and we&apos;ll
          reply with availability, shipping and payment details.
        </p>

        {lines.length > 0 && (
          <div className="mt-5 rounded-2xl border border-stone-800 bg-[#151c15] p-4 font-mono text-xs space-y-1.5">
            {lines.map((line) => (
              <div key={line} className="text-stone-300">
                {line.slice(2)}
              </div>
            ))}
            <div className="flex justify-between border-t border-stone-800 pt-2 text-stone-400">
              <span>Subtotal (before shipping)</span>
              <span className="text-emerald-400">${subtotal}</span>
            </div>
          </div>
        )}

        <a
          href={mailto}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-bold text-black transition-all hover:bg-emerald-400 shadow-[0_0_20px_rgba(34,197,94,0.4)]"
        >
          <Mail className="w-4 h-4" />
          Email {SUPPORT_EMAIL}
        </a>
        <p className="mt-3 text-center text-[11px] text-stone-500 font-mono">
          Your cart is filled into the email. No payment is taken on this site.
        </p>
      </div>
    </div>
  );
}
