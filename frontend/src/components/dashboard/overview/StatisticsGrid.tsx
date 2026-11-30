import StatCard from "./StatCard";

const statistics = [
  {
    title: "Total Donations",
    value: "0 ETB",
  },
  {
    title: "Successful Donations",
    value: "0",
  },
  {
    title: "Pending Donations",
    value: "0",
  },
];

export default function StatisticsGrid() {
  return (
    <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {statistics.map((stat) => (
        <StatCard key={stat.title} title={stat.title} value={stat.value} />
      ))}
    </section>
  );
}
