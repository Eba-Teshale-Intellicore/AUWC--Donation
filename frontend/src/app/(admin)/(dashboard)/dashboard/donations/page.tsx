interface DonationPageProps {
  id: string;
}

export default function DonationPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white">
        Donations
      </h1>
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        Manage your donations and view donation history.
      </p>
    </div>
  );
}
