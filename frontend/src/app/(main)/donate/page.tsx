"use client";

import Image from "next/image";
import React, { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import axios from "axios";
import api from "@/lib/axios";
import { motion } from "framer-motion";
import { HandCoins, Loader2, Mail, Phone, User, UserRound } from "lucide-react";

const donationSchema = z.object({
  amount: z
    .number()
    .finite("Please enter a valid amount")
    .positive("Donation amount must be greater than zero")
    .max(500_000, "Maximum donation is 500,000 ETB"),

  firstName: z
    .string()
    .trim()
    .min(2, "First name must contain at least 2 characters"),

  lastName: z
    .string()
    .trim()
    .min(2, "Last name must contain at least 2 characters"),

  email: z.string().trim().email("Please enter a valid email address"),

  // phoneNumber: z
  //   .string()
  //   .trim()
  //   .regex(/^\+?[0-9]{10,15}$/, "Please enter a valid phone number"),
  phoneNumber: z
    .string()
    .trim()
    .regex(
      /^(09|07)\d{8}$|^\+251[79]\d{8}$/,
      "Enter a valid Ethiopian phone number",
    ),
});

type DonationData = z.infer<typeof donationSchema>;
type DonationPayload = DonationData & {
  currency: "ETB";
};
export default function Donate() {
  const [selectedAmount, setSelectAmount] = useState<number | null>(50);
  const [customAmount, setCustomAmount] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [errors, setErrors] = useState<
    Partial<Record<keyof DonationData, string>>
  >({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const amounts = [50, 100, 500, 1000, 5000];

  const handlePresentAmount = (amount: number) => {
    setSelectAmount(amount);
    setCustomAmount("");

    setErrors((prev) => ({
      ...prev,
      amount: undefined,
    }));
  };

  const handleCustomAmount = (value: string) => {
    setCustomAmount(value);
    setSelectAmount(null);

    setErrors((prev) => ({
      ...prev,
      amount: undefined,
    }));
  };
  const finalAmount =
    customAmount.trim() !== "" ? Number(customAmount) : selectedAmount;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const result = donationSchema.safeParse({
      amount: finalAmount,
      firstName,
      lastName,
      email,
      phoneNumber,
    });

    if (!result.success) {
      const fieldErrors: Partial<Record<keyof DonationData, string>> = {};

      result.error.issues.forEach((issue) => {
        const field = issue.path[0] as keyof DonationData;

        if (!fieldErrors[field]) {
          fieldErrors[field] = issue.message;
        }
      });

      setErrors(fieldErrors);
      toast.error("Please correct the form errors.");
      return;
    }

    setErrors({});

    const donationData: DonationPayload = {
      ...result.data,
      currency: "ETB",
    };

    // Next: Send donationData to your Server API.
    setIsSubmitting(true);
    try {
      const res = await api.post("/donations/", donationData);

      const checkoutUrl = res.data.checkout_url;

      if (!checkoutUrl) {
        toast.error("Checkout URL was not provided.");
        return;
      }

      const parsedUrl = new URL(checkoutUrl);

      if (parsedUrl.origin !== "https://checkout.chapa.co") {
        toast.error("Invalid payment checkout URL.");
        return;
      }
      window.location.assign(parsedUrl.toString());
      toast.success("Donation initialized successfully!");
      return;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const message =
          error.response?.data?.message ??
          (error.code === "ECONNABORTED"
            ? "The request took too long. Please check your payment status before retrying."
            : "Unable to connect to server.");

        toast.error(message);
      } else {
        toast.error("An unexpected error occurred.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // -------------------------------------------
  //  Input fields
  // -------------------------------------------

  const inputClass =
    "w-full rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#A56BB8] focus:ring-2 focus:ring-[#A56BB8]/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white dark:placeholder:text-zinc-500";
  //

  // 7. Primary button
  // -------------------------------------------

  const buttonClass =
    "mt-8 group flex w-full items-center justify-center gap-2 rounded-xl bg-[#A56BB8] px-6 py-4 text-sm font-bold text-white shadow-[0_4px_20px_rgba(165,107,184,0.16)] transition-all duration-200 ease-out hover:bg-[#89539F] hover:shadow-[0_6px_24px_rgba(165,107,184,0.28)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A2D8] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#0B0B0C] disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none";
  //

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-black dark:text-white">
      <main>
        {/* Hero */}
        <section className="relative h-[280px] overflow-hidden bg-zinc-900 sm:h-[320px] lg:h-[360px]">
          <Image
            src="/doantep.jpg"
            alt="Community members supporting a shared mission"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />

          <div className="absolute inset-0 bg-gradient-to-r from-[#241024]/80 via-[#521842]/55 to-[#241024]/70" />

          <motion.div
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center text-white"
          >
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Make a Difference Today
            </h1>

            <p className="mt-4 max-w-2xl text-sm text-white/90 sm:text-base lg:text-lg">
              Together, we can support our community and create a better future.
            </p>
          </motion.div>
        </section>

        {/* Donation content */}
        <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <div className="mb-8">
            <p className="text-sm font-semibold uppercase tracking-wider text-[#A56BB8]">
              Fellowship Fund
            </p>

            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              Make Your Donation
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-500 dark:text-zinc-400">
              Every contribution helps us continue our mission and support our
              fellowship community.
            </p>
          </div>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-8">
            {/* Amount selection */}
            <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="border-b border-zinc-200 p-5 sm:p-6 dark:border-zinc-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#A56BB8]/10 text-[#A56BB8]">
                    <HandCoins size={23} />
                  </div>

                  <div>
                    <h3 className="font-bold text-zinc-900 dark:text-white">
                      Select Donation Amount
                    </h3>
                    <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                      Choose an amount or enter your own contribution.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-7 p-5 sm:p-6">
                {/* Preset amounts */}
                <div>
                  <label className="mb-3 block text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                    Choose an amount
                  </label>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {amounts.map((amount) => {
                      const isSelected = selectedAmount === amount;

                      return (
                        <button
                          key={amount}
                          type="button"
                          onClick={() => handlePresentAmount(amount)}
                          aria-pressed={isSelected}
                          className={`rounded-xl border px-3 py-3 text-sm font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A56BB8] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900 ${
                            isSelected
                              ? "border-[#A56BB8] bg-[#A56BB8] text-white shadow-md shadow-purple-900/15"
                              : "border-zinc-200 bg-white text-zinc-700 hover:border-[#A56BB8] hover:bg-[#A56BB8]/5 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-[#A56BB8]/10"
                          }`}
                        >
                          {amount.toLocaleString("en-ET")} Birr
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom amount */}
                <div>
                  <label
                    htmlFor="customAmount"
                    className="mb-2 block text-sm font-semibold text-zinc-700 dark:text-zinc-200"
                  >
                    Enter Custom Amount
                  </label>

                  <p className="mb-3 text-sm text-zinc-500 dark:text-zinc-400">
                    You can enter any amount up to 500,000 ETB.
                  </p>

                  <div className="relative">
                    <HandCoins
                      size={18}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
                    />

                    <input
                      type="number"
                      id="customAmount"
                      min="1"
                      max="500000"
                      step="0.01"
                      inputMode="decimal"
                      name="customAmount"
                      value={customAmount}
                      onChange={(e) => handleCustomAmount(e.target.value)}
                      placeholder="Enter amount in Birr"
                      aria-invalid={!!errors.amount}
                      aria-describedby={
                        errors.amount ? "amount-error" : undefined
                      }
                      className={inputClass + " pl-10"}
                    />
                  </div>

                  {errors.amount && (
                    <p
                      id="amount-error"
                      className="mt-2 text-sm font-medium text-red-600"
                    >
                      {errors.amount}
                    </p>
                  )}
                </div>

                {/* Selected amount display */}
                <div className="rounded-xl border border-[#A56BB8]/20 bg-[#A56BB8]/5 p-5 dark:bg-[#A56BB8]/10">
                  <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
                    Your donation amount
                  </p>

                  <div className="mt-2 flex items-end justify-between gap-3">
                    <p className="text-3xl font-extrabold text-[#A56BB8]">
                      {finalAmount !== null &&
                      Number.isFinite(finalAmount) &&
                      finalAmount > 0
                        ? `${finalAmount.toLocaleString("en-ET")} Birr`
                        : "Select an amount"}
                    </p>

                    <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                      ETB
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Donor information */}
            <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <div className="border-b border-zinc-200 p-5 sm:p-6 dark:border-zinc-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#A56BB8]/10 text-[#A56BB8]">
                    <UserRound size={22} />
                  </div>

                  <div>
                    <h3 className="font-bold text-zinc-900 dark:text-white">
                      Donor Information
                    </h3>
                    <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                      Enter your details to continue.
                    </p>
                  </div>
                </div>
              </div>

              <form
                onSubmit={handleSubmit}
                noValidate
                className="space-y-5 p-5 sm:p-6"
              >
                {/* First and last name */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-zinc-700 dark:text-zinc-200">
                    Full Name
                  </label>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <div className="relative">
                        <User
                          size={18}
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
                        />

                        <input
                          type="text"
                          id="firstName"
                          name="firstName"
                          value={firstName}
                          required
                          aria-invalid={!!errors.firstName}
                          aria-describedby={
                            errors.firstName ? "firstName-error" : undefined
                          }
                          onChange={(e) => {
                            setFirstName(e.target.value);
                            setErrors((prev) => ({
                              ...prev,
                              firstName: undefined,
                            }));
                          }}
                          placeholder="First name"
                          autoComplete="given-name"
                          className={inputClass + " pl-10"}
                        />
                      </div>

                      {errors.firstName && (
                        <p
                          id="firstName-error"
                          className="mt-2 text-sm font-medium text-red-600"
                        >
                          {errors.firstName}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="relative">
                        <UserRound
                          size={18}
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
                        />

                        <input
                          type="text"
                          id="lastName"
                          name="lastName"
                          value={lastName}
                          required
                          aria-invalid={!!errors.lastName}
                          aria-describedby={
                            errors.lastName ? "lastName-error" : undefined
                          }
                          onChange={(e) => {
                            setLastName(e.target.value);
                            setErrors((prev) => ({
                              ...prev,
                              lastName: undefined,
                            }));
                          }}
                          placeholder="Last name"
                          autoComplete="family-name"
                          className={inputClass + " pl-10"}
                        />
                      </div>

                      {errors.lastName && (
                        <p
                          id="lastName-error"
                          className="mt-2 text-sm font-medium text-red-600"
                        >
                          {errors.lastName}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label
                    htmlFor="email"
                    className="mb-2 block text-sm font-semibold text-zinc-700 dark:text-zinc-200"
                  >
                    Email Address
                  </label>

                  <div className="relative">
                    <Mail
                      size={18}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
                    />

                    <input
                      type="email"
                      id="email"
                      name="email"
                      value={email}
                      required
                      aria-invalid={!!errors.email}
                      aria-describedby={
                        errors.email ? "email-error" : undefined
                      }
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setErrors((prev) => ({
                          ...prev,
                          email: undefined,
                        }));
                      }}
                      placeholder="Enter your email address"
                      autoComplete="email"
                      className={inputClass + " pl-10"}
                    />
                  </div>

                  {errors.email && (
                    <p
                      id="email-error"
                      className="mt-2 text-sm font-medium text-red-600"
                    >
                      {errors.email}
                    </p>
                  )}
                </div>

                {/* Phone */}
                <div>
                  <label
                    htmlFor="phone"
                    className="mb-2 block text-sm font-semibold text-zinc-700 dark:text-zinc-200"
                  >
                    Phone Number
                  </label>

                  <div className="relative">
                    <Phone
                      size={18}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
                    />

                    <input
                      type="tel"
                      id="phone"
                      name="phoneNumber"
                      value={phoneNumber}
                      required
                      aria-invalid={!!errors.phoneNumber}
                      aria-describedby={
                        errors.phoneNumber ? "phone-error" : undefined
                      }
                      onChange={(e) => {
                        setPhoneNumber(e.target.value);
                        setErrors((prev) => ({
                          ...prev,
                          phoneNumber: undefined,
                        }));
                      }}
                      placeholder="09XXXXXXXX or +251..."
                      autoComplete="tel"
                      className={inputClass + " pl-10"}
                    />
                  </div>

                  {errors.phoneNumber && (
                    <p
                      id="phone-error"
                      className="mt-2 text-sm font-medium text-red-600"
                    >
                      {errors.phoneNumber}
                    </p>
                  )}
                </div>

                {/* Submit */}
                <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={buttonClass + " mt-0 w-full"}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        <span>Processing...</span>
                      </>
                    ) : (
                      <>
                        <HandCoins size={19} />
                        <span>Continue to Payment</span>
                      </>
                    )}
                  </button>

                  <p className="mt-4 text-center text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                    Your donation information will be submitted securely.
                    Payment confirmation will be based on verified payment
                    status.
                  </p>
                </div>
              </form>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
