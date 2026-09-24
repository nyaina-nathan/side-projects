'use client'

import { initializePaddle, type Paddle } from "@paddle/paddle-js";


async function openCheckout() {
    try {
        const paddleToken = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN;
        const priceId = process.env.NEXT_PUBLIC_PADDLE_PRICE_ID;

        if (!paddleToken || !priceId) {
            throw new Error("Missing Paddle environment variables");
        }

        const paddle: Paddle | undefined = await initializePaddle({
            environment: "sandbox",
            token: paddleToken,
        });

        paddle?.Checkout.open({
            items: [
                { priceId, quantity: 1 },
            ],
        });
    } catch (error) {
        console.error("Unable to initialize Paddle checkout", error);
    }
}

export default function PaddleButton () {
    return (
        <button
        onClick={openCheckout}
        className="h-11 w-full border border-neutral-900 bg-neutral-900 px-6 text-xs font-bold uppercase tracking-[0.22em] text-white transition hover:bg-white hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
            Welcome to paddle gang
        </button>
    )
}
