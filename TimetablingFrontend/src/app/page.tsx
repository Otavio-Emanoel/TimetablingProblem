import { api } from "@/services/api";
import Dashboard from "@/components/Dashboard";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams?: Promise<{ classGroupId?: string; tab?: string }>;
}) {
  const params = await searchParams;

  const healthCheck = await api
    .getHealth()
    .then((h) => h.status === "ok")
    .catch(() => false);

  const [summary, professors, classGroups, subjects, demands, timeslots, unavailability, preferences] =
    await Promise.all([
      api.getSummary().catch(() => ({
        timeslots: 0,
        professors: 0,
        classGroups: 0,
        subjects: 0,
        lessons: 0,
      })),
      api.getProfessors().catch(() => []),
      api.getClasses().catch(() => []),
      api.getSubjects().catch(() => []),
      api.getDemands().catch(() => []),
      api.getTimeslots().catch(() => []),
      api.getUnavailability().catch(() => []),
      api.getPreferences().catch(() => []),
    ]);

  const parsedClassId = params?.classGroupId ? Number(params.classGroupId) : NaN;
  const selectedClassId =
    Number.isInteger(parsedClassId) && classGroups.some((cg) => cg.id === parsedClassId)
      ? parsedClassId
      : classGroups[0]?.id ?? null;

  const initialGrade = selectedClassId
    ? await api.getGrade(selectedClassId).catch(() => [])
    : [];

  return (
    <Dashboard
      data={{
        summary,
        professors,
        classGroups,
        subjects,
        demands,
        timeslots,
        unavailability,
        preferences,
        initialGrade,
        backendOnline: healthCheck,
        initialTab: params?.tab,
        initialSelectedClassId: selectedClassId,
      }}
    />
  );
}
