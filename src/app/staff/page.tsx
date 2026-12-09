"use client";

import { useState, useEffect, useCallback } from "react";
import {
  staffApi,
  MemberSearchResult,
  OpenVisit,
  CheckInDto,
} from "@/lib/staff-api";
import CheckInScreen from "./components/CheckInScreen";
import TreatmentRoomScreen from "./components/TreatmentRoomScreen";
import DischargeScreen from "./components/DischargeScreen";
import { ErrorBoundary } from "./components/ErrorBoundary";

type Screen = "overview" | "checkin" | "treatment" | "discharge";

interface DashboardCamp {
  id: string;
  name: string;
  expectedMembers: number;
  startDate: string;
  venue: string;
}

interface Stats {
  branchMemberCount: number;
  upcomingCamps: DashboardCamp[];
  totalClaimsPending: number;
}

export default function StaffDashboardPage() {
  const [currentScreen, setCurrentScreen] = useState<Screen>("overview");
  const [stats, setStats] = useState<Stats | null>(null);
  const [searchResult, setSearchResult] = useState<MemberSearchResult | null>(
    null,
  );

  const [openVisit, setOpenVisit] = useState<OpenVisit | null>(null);

  const fetchStats = useCallback(async () => {
    try {
      const data = await staffApi.getStats();
      setStats(data);
    } catch (error) {
      console.error("Failed to fetch stats:", error);
    }
  }, []); // Empty dependency array means this function is stable across re-renders

  useEffect(() => {
    const initStats = async () => {
      if (currentScreen === "overview") {
        await fetchStats();
      }
    };
    initStats();
  }, [currentScreen, fetchStats]); // Added fetchStats to dependencies

  const handleSearch = async (phoneNumber: string) => {
    try {
      const result = await staffApi.searchMember(phoneNumber);
      console.log("Search result:", result);
      setSearchResult(result);

      // If member not found or inactive, just show the result on checkin screen
      if (!result.found || !result.active || !result.member) {
        console.log("Member not found or inactive");
        return;
      }

      // Member found and active - check for open visit
      try {
        const visit = await staffApi.getOpenVisit(result.member.id);
        console.log("Open visit response:", visit);

        if (visit) {
          console.log("Visit has member?", !!visit.member);
          console.log("Visit has subscription?", !!visit.member?.subscription);

          // Validate before switching
          if (!visit.member || !visit.member.subscription) {
            console.error("Invalid visit data:", visit);
            alert("Error: Visit data is incomplete. Please contact support.");
            return;
          }

          // Has open visit - go to treatment
          setOpenVisit(visit);
          setCurrentScreen("treatment");
        }
        // If no visit, stay on checkin screen (already there)
      } catch (visitError) {
        // Error fetching visit - stay on checkin screen
        console.error("Error fetching open visit:", visitError);
      }
    } catch (error: unknown) {
      console.error("Search error:", error);
      alert(error instanceof Error ? error.message : "Failed to search member");
    }
  };

  const handleCheckIn = async (data: CheckInDto) => {
    try {
      await staffApi.checkIn(data);
      // Immediately re-search the same number — the open visit now exists
      // so handleSearch will find it and auto-transition to treatment screen
      await handleSearch(data.phoneNumber);
    } catch (error: unknown) {
      console.error("Check-in error:", error);
      alert(
        error instanceof Error ? error.message : "Failed to check in patient",
      );
    }
  };

  const handleProcedureAdded = async () => {
    if (openVisit) {
      try {
        // Refresh the open visit
        const visit = await staffApi.getOpenVisit(openVisit.visit.memberId);
        if (visit) {
          setOpenVisit(visit);
        }
      } catch (error) {
        console.error("Failed to refresh visit after procedure:", error);
      }
    }
  };

  const handleDischarge = async (visitId: string) => {
    try {
      await staffApi.dischargeVisit(visitId);
      // Reset state and go back to overview
      setSearchResult(null);
      setOpenVisit(null);
      setCurrentScreen("overview");
      alert("Patient discharged successfully! SMS notification sent.");
    } catch (error: unknown) {
      alert(
        error instanceof Error ? error.message : "Failed to discharge patient",
      );
    }
  };

  return (
    <div className="space-y-6">
      {currentScreen === "overview" && (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
              Patient check-in
            </h1>
            <button
              onClick={() => setCurrentScreen("checkin")}
              className="min-h-11 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-800"
            >
              Start check-in
            </button>
          </div>

          <div className="grid gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-2 dark:border-gray-700 dark:bg-gray-700">
            <div className="bg-white p-4 dark:bg-gray-800">
              <p className="mb-1 text-sm font-medium text-slate-600 dark:text-slate-300">
                Branch Members
              </p>
              <p className="text-2xl font-semibold tabular-nums text-slate-950 dark:text-white">
                {stats?.branchMemberCount || 0}
              </p>
            </div>
            <div className="bg-white p-4 dark:bg-gray-800">
              <p className="mb-1 text-sm font-medium text-slate-600 dark:text-slate-300">
                Pending Claims
              </p>
              <p className="text-2xl font-semibold tabular-nums text-slate-950 dark:text-white">
                {stats?.totalClaimsPending || 0}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
            <h2 className="mb-4 text-lg font-semibold text-slate-950 dark:text-white">
              Upcoming Clinics
            </h2>
            <div className="space-y-4">
              {!stats?.upcomingCamps || stats.upcomingCamps.length === 0 ? (
                <p className="py-4 text-sm text-slate-600 dark:text-slate-300">
                  No upcoming clinics scheduled
                </p>
              ) : (
                stats.upcomingCamps.map((camp: DashboardCamp) => (
                  <div
                    key={camp.id}
                    className="flex items-center justify-between gap-4 border-t border-slate-100 py-4 dark:border-gray-700"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-emerald-50 font-semibold tabular-nums text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                        {new Date(camp.startDate).getDate()}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-950 dark:text-white">{camp.name}</p>
                        <p className="text-sm text-slate-600 dark:text-slate-300">{camp.venue}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold tabular-nums text-emerald-800 dark:text-emerald-300">
                        {camp.expectedMembers}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        Registered
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {currentScreen === "checkin" && (
        <ErrorBoundary>
          <CheckInScreen
            searchResult={searchResult}
            onSearch={handleSearch}
            onCheckIn={handleCheckIn}
          />
        </ErrorBoundary>
      )}

      {currentScreen === "treatment" && openVisit && (
        <ErrorBoundary>
          <TreatmentRoomScreen
            visit={openVisit}
            onProcedureAdded={handleProcedureAdded}
            onDischarge={() => setCurrentScreen("discharge")}
          />
        </ErrorBoundary>
      )}

      {currentScreen === "discharge" && openVisit && (
        <DischargeScreen
          visit={openVisit}
          onDischarge={handleDischarge}
          onBack={() => setCurrentScreen("treatment")}
        />
      )}
    </div>
  );
}
