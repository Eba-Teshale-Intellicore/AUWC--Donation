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
    <div className="flex min-h-screen w-full flex-col bg-zinc-100 dark:bg-black">
      <main className="w-full">
        <section className="relative w-full">
          <div className="group relative h-[450px] w-full overflow-hidden bg-zinc-900">
            <Image
              src="/doantep.jpg"
              alt="Donation campaign"
              fill
              priority
              sizes="100vw"
              className="object-cover object-center transition-transform duration-700 group-hover:scale-105"
            />
            {/* Soft purple overlay */}

            <div className="pointer-events-none absolute inset-0 bg-[#521842]/40 transition-colors duration-500 group-hover:bg-[#521842]/50" />
          </div>

          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-4 text-center text-white"
          >
            <h1 className="text-4xl font-black md:text-6xl">
              Make a Difference Today
            </h1>

            <p className="mt-4 max-w-xl text-lg">
              Together, we can support our community and create a better future.
            </p>
          </motion.div>
        </section>
        <div className="space-y-8 mx-auto mt-4 flex  flex-col gap-8 px-6 py-10 lg:flex-row lg:px-10">
          {/* max-w-7xl */}
          <div className="w-full flex-1 text-zinc-900 dark:text-white">
            <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <h1 className="text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
                  Support Our Fellow Mission
                </h1>

                <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                  Give your offering or special donation online and help us
                  continue serving our Fellow community.
                </p>
              </div>
            </section>
            <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <div className="border-b border-zinc-200 p-4 sm:p-5 dark:border-zinc-800">
                <div>
                  <h2 className="font-semibold text-zinc-900 dark:text-white">
                    Select an Amount to Donate
                  </h2>

                  <p className="mt-1 text-sm text-zinc-500">
                    Choose the amount you would like to contribute.
                  </p>
                </div>
              </div>
              <div className="space-y-4 border-b border-zinc-200 p-4 sm:p-5 dark:border-zinc-800">
                <div className="my-5 flex flex-wrap items-center gap-5">
                  {amounts.map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      onClick={() => handlePresentAmount(amount)}
                      aria-pressed={selectedAmount === amount}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#A56BB8] px-4 py-3 text-sm font-bold text-zinc-900 transition-all duration-200 hover:bg-[#89539F]
                        dark:text-white ${
                          selectedAmount === amount
                            ? "bg-[#A56BB8] shadow-md shadow-purple-900/15"
                            : "dark:bg-zinc-950"
                        }`}
                    >
                      {amount.toLocaleString()} Birr
                    </button>
                  ))}
                </div>
                <div className="border-b border-zinc-200 p-4 sm:p-5 dark:border-zinc-800">
                  <div>
                    <h2 className="font-semibold text-zinc-900 dark:text-white">
                      Enter Custom Amount
                    </h2>
                    <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                      Enter the amount you would like to contribute.
                    </p>
                  </div>
                  <label
                    htmlFor="customAmount"
                    className="mb-2 block text-sm font-medium"
                  >
                    Custom donation amount (ETB)
                  </label>
                  <div className="relative flex-1">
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
                      className={inputClass + " pl-10"}
                    />
                    {errors.amount && (
                      <p className="mt-2 text-sm font-medium text-red-600">
                        {errors.amount}
                      </p>
                    )}
                  </div>
                  <div className="mt-8">
                    <p className="text-lg text-gray-500 dark:text-gray-400">
                      Your donation amount:
                    </p>
                    <p className="mt-2 text-3xl font-black text-amber-600 dark:text-amber-500">
                      {finalAmount && finalAmount > 0
                        ? `${finalAmount.toLocaleString()} Birr`
                        : "Select an amount"}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>
          <div className="w-full flex-1 text-zinc-900 dark:text-white">
            <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <h1 className="text-xl font-bold text-zinc-900 sm:text-2xl dark:text-white">
                  Donor Information
                </h1>

                <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                  Enter your information to continue with your donation.
                </p>
              </div>
            </section>
            <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <div>
                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="max-w-lg space-y-5 p-5 sm:p-6"
                >
                  <div>
                    <h2 className="font-semibold text-zinc-900 dark:text-white">
                      Your Name
                    </h2>
                    <div className=" flex flex-row gap-3">
                      <div className="w-full">
                        <label htmlFor="firstName" className="sr-only">
                          First Name
                        </label>
                        <div className="relative flex-1">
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
                            placeholder="your first name... "
                            aria-label="First name"
                            autoComplete="given-name"
                            className={inputClass + " pl-10"}
                          />{" "}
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
                      <div className="w-full">
                        <label htmlFor="lastName" className="sr-only">
                          Last Name
                        </label>
                        <div className="relative flex-1">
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
                            placeholder="your last name... "
                            aria-label="Last name"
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
                  <div>
                    <h2 className="font-semibold text-zinc-900 dark:text-white">
                      Email
                    </h2>
                    <div className=" flex flex-row gap-3">
                      <div className="w-full">
                        <label htmlFor="email" className="sr-only">
                          Email
                        </label>
                        <div className="relative flex-1">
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
                            placeholder="Email address"
                            aria-label="Email address"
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
                    </div>
                  </div>
                  <div>
                    <h2 className="font-semibold text-zinc-900 dark:text-white">
                      Phone
                    </h2>
                    <div className=" flex flex-row gap-3">
                      <div className="w-full">
                        <label htmlFor="phone" className="sr-only">
                          Phone
                        </label>
                        <div className="relative flex-1">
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
                            placeholder="Phone number"
                            autoComplete="tel"
                            className={inputClass + " pl-10"}
                          />
                          {errors.phoneNumber && (
                            <p
                              id="phone-error"
                              className="mt-2 text-sm font-medium text-red-600"
                            >
                              {errors.phoneNumber}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className={buttonClass}
                    >
                      {isSubmitting ? (
                        <>
                          {" "}
                          <Loader2 className="h-5 w-5 animate-spin" />
                          <span>Processing...</span>
                        </>
                      ) : (
                        <>
                          <span>Continue to Payment</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </section>
          </div>
          {/* <section className="mx-auto mt-4 flex max-w-7xl flex-col gap-8 px-6 py-10 md:flex-row md:px-10">

            <div className="space-y-8">
              <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                <div className="mt-8">
                  <div>
                    <h2 className="font-semibold text-zinc-900 dark:text-white">
                      Select an Amount to Donate
                    </h2>
                    <p className="mt-1 text-sm text-zinc-500">
                      donation record(s) found
                    </p>
                  </div>

                  <div className="my-5 flex flex-wrap items-center gap-5">
                    {amounts.map((amount) => (
                      <button
                        key={amount}
                        type="button"
                        onClick={() => handlePresentAmount(amount)}
                        aria-pressed={selectedAmount === amount}
                        className={`rounded-xl border px-6 py-3 font-semibold transition-all duration-200 ${
                          selectedAmount === amount
                            ? "border-[#521842] bg-[#521842] text-white shadow-md shadow-purple-900/15"
                            : "border-[#E5D5EC] bg-white text-[#521842] hover:border-[#A56BB8] hover:bg-[#F8F3FA] dark:bg-zinc-950 dark:text-[#C8A2D8]"
                        }`}
                      >
                        {amount.toLocaleString()} Birr
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <div className="mt-8 max-w-md">
                <label
                  htmlFor="customAmount"
                  className="font-black md:text-2xl"
                >
                  Enter Custom Amount
                </label>
                <div className="mt-4">
                  <input
                    id="customAmount"
                    type="number"
                    min="1"
                    step="0.01"
                    placeholder="Enter amount in Birr"
                    value={customAmount}
                    onChange={(e) => handleCustomAmount(e.target.value)}
                    className={inputClass}
                  />
                  {errors.amount && (
                    <p className="mt-2 text-sm font-medium text-red-600">
                      {errors.amount}
                    </p>
                  )}
                </div>

                <div className="mt-8">
                  <p className="text-lg text-gray-500 dark:text-gray-400">
                    Your donation amount:
                  </p>
                  <p className="mt-2 text-3xl font-black text-amber-600 dark:text-amber-500">
                    {finalAmount && finalAmount > 0
                      ? `${finalAmount.toLocaleString()} Birr`
                      : "Select an amount"}
                  </p>
                </div>
              </div>
            </div>

            <div className="w-full flex-1 text-zinc-900 dark:text-white md:pt-2"></div>
          </section> */}
        </div>
      </main>
    </div>
  );
}
