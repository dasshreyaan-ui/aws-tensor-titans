

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  Bell,
  CalendarDays,
  Clock,
  CheckCircle,
  AlertTriangle,
  FileText,
  UploadCloud,
  LayoutDashboard,
  Users,
  ArrowUpRight,
  Filter,
  X,
} from "lucide-react";

type Notice = {
  id: number;
  title: string;
  deadline: string;
  audience: string;
  action: string;
  summary: string;
};

const initialNotices: Notice[] = [
  {
    id: 1,
    title: "Semester Examination Registration",
    deadline: "2026-12-15",
    audience: "All Students",
    action: "Complete examination registration",
    summary: "Students must complete their semester examination registration before the deadline.",
  },
  {
    id: 2,
    title: "Assignment Submission - Data Structures",
    deadline: "2026-12-18",
    audience: "CSE Students",
    action: "Submit the assignment",
    summary: "Submit the Data Structures assignment through the college portal.",
  },
  {
    id: 3,
    title: "Internship Application Notice",
    deadline: "2026-12-24",
    audience: "3rd Year Students",
    action: "Apply for internship",
    summary: "Eligible students can apply for the upcoming internship programme.",
  },
  {
    id: 4,
    title: "College Fee Payment",
    deadline: "2026-12-14",
    audience: "All Students",
    action: "Pay semester fees",
    summary: "Students are requested to clear their pending semester fees.",
  },
  {
    id: 5,
    title: "Technical Fest Registration",
    deadline: "2027-01-05",
    audience: "All Departments",
    action: "Register for the event",
    summary: "Register for the annual technical festival before registration closes.",
  },
];

function getDaysLeft(deadline: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dueDate = new Date(`${deadline}T00:00:00`);
  return Math.ceil(
    (dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
}

function getUrgency(deadline: string) {
  const days = getDaysLeft(deadline);

  if (days < 0) return "Expired";
  if (days <= 1) return "Urgent";
  if (days <= 2) return "Approaching";
  return "Safe";
}

export default function Dashboard() {
  const [notices, setNotices] = useState<Notice[]>(initialNotices);
  const [isMounted, setIsMounted] = useState(false);
  const [isFetchingNotices, setIsFetchingNotices] = useState(true);
  const [apiError, setApiError] = useState("");

useEffect(() => {
  const saved = localStorage.getItem("noticeai_notices");

  if (saved) {
    try {
      const savedNotices: Notice[] = JSON.parse(saved);
      setNotices([...savedNotices, ...initialNotices]);
    } catch {
      console.error("Could not load saved notices");
    }
  }
}, []);
useEffect(() => {
  setIsMounted(true);
}, []);
useEffect(() => {
  async function fetchNotices() {
    setIsFetchingNotices(true);
    setApiError("");

    try {
      const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

      if (!API_URL) {
        throw new Error("AWS API URL is missing.");
      }

      const response = await fetch(`${API_URL}/notices`);

      if (!response.ok) {
        throw new Error(`AWS API Error: ${response.status}`);
      }

      const data: Notice[] = await response.json();

      setNotices(data);
    } catch (error) {
      console.error("AWS API Error:", error);

      setApiError(
        "Unable to connect to AWS. Showing available demo notices."
      );
    } finally {
      setIsFetchingNotices(false);
    }
  }

  fetchNotices();
}, []);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null);

  
  const filteredNotices = useMemo(() => {
    if (!isMounted) return [];

    return notices.filter((notice) => {
      const matchesSearch =
        notice.title.toLowerCase().includes(search.toLowerCase()) ||
        notice.audience.toLowerCase().includes(search.toLowerCase());

      const urgency = getUrgency(notice.deadline);
      const matchesFilter = filter === "All" || urgency === filter;

      return matchesSearch && matchesFilter;
    });
  }, [notices, search, filter, isMounted]);

  const urgentCount = isMounted
  ? notices.filter((n) => getUrgency(n.deadline) === "Urgent").length
  : 0;

const approachingCount = isMounted
  ? notices.filter((n) => getUrgency(n.deadline) === "Approaching").length
  : 0;

const safeCount = isMounted
  ? notices.filter((n) => getUrgency(n.deadline) === "Safe").length
  : 0;

const expiredCount = isMounted
  ? notices.filter((n) => getUrgency(n.deadline) === "Expired").length
  : 0;
  function urgencyStyle(urgency: string) {
    switch (urgency) {
      case "Urgent":
        return "bg-red-500/10 text-red-400 border-red-500/20";
      case "Approaching":
        return "bg-yellow-500/10 text-yellow-400 border-yellow-500/20";
      case "Safe":
        return "bg-green-500/10 text-green-400 border-green-500/20";
      default:
        return "bg-slate-500/10 text-slate-400 border-slate-500/20";
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white flex">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 bg-slate-900 border-r border-slate-800 p-6 flex-col">
        <h1 className="text-2xl font-bold text-blue-400 mb-12">
          NoticeAI.
        </h1>

        <p className="text-xs text-slate-500 uppercase mb-4">
          Workspace
        </p>

        <div className="flex items-center gap-3 bg-blue-600/15 text-blue-400 p-3 rounded-xl mb-3">
          <LayoutDashboard size={19} />
          Dashboard
        </div>

        <Link
          href="/upload"
          className="flex items-center gap-3 text-slate-400 hover:text-white p-3 rounded-xl hover:bg-slate-800"
        >
          <UploadCloud size={19} />
          Upload Notice
        </Link>

        <div className="mt-auto text-xs text-slate-500">
          NoticeAI College Manager
          <br />
          Frontend Demo v1.0
        </div>
      </aside>

      {/* Main content */}
      <section className="flex-1 p-5 md:p-10 overflow-hidden">
        <header className="flex flex-wrap justify-between items-center gap-4 mb-10">
          <div>
            <p className="text-slate-500 text-sm mb-1">
              Workspace / Overview
            </p>
            <h2 className="text-3xl font-bold">Dashboard</h2>
            <p className="text-slate-400 mt-2">
              Your college deadlines, organized intelligently.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-slate-900 border border-slate-800 p-3 rounded-xl">
              <Bell size={20} className="text-slate-300" />
            </div>
            <Link
              href="/upload"
              className="bg-blue-600 hover:bg-blue-700 px-5 py-3 rounded-xl flex items-center gap-2 font-semibold"
            >
              <UploadCloud size={18} />
              Upload Notice
            </Link>
          </div>
        </header>

        {/* Statistics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="flex justify-between mb-5">
              <FileText className="text-blue-400" />
              <ArrowUpRight className="text-slate-600" />
            </div>
            <p className="text-slate-400 text-sm">Total Notices</p>
            <h3 className="text-3xl font-bold mt-1">{notices.length}</h3>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="flex justify-between mb-5">
              <AlertTriangle className="text-red-400" />
              <span className="text-xs text-red-400">Action needed</span>
            </div>
            <p className="text-slate-400 text-sm">Urgent</p>
            <h3 className="text-3xl font-bold mt-1">{urgentCount}</h3>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="flex justify-between mb-5">
              <Clock className="text-yellow-400" />
              <span className="text-xs text-yellow-400">Within 48 hours</span>
            </div>
            <p className="text-slate-400 text-sm">Approaching</p>
            <h3 className="text-3xl font-bold mt-1">{approachingCount}</h3>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="flex justify-between mb-5">
              <CheckCircle className="text-green-400" />
              <span className="text-xs text-green-400">On track</span>
            </div>
            <p className="text-slate-400 text-sm">Safe</p>
            <h3 className="text-3xl font-bold mt-1">{safeCount}</h3>
          </div>
        </div>

        {/* Search and filter */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 mb-6">
          <div className="flex flex-col lg:flex-row gap-4 justify-between">
            <div className="relative flex-1">
              <Search
                size={19}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notices or audience..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl py-3 pl-12 pr-4 outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter size={18} className="text-slate-400" />
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-xl px-4 py-3 outline-none"
              >
                <option value="All">All Notices</option>
                <option value="Urgent">Urgent</option>
                <option value="Approaching">Approaching</option>
                <option value="Safe">Safe</option>
                <option value="Expired">Expired</option>
              </select>
            </div>
          </div>
        </div>

        {/* Notice list */}
        <div className="flex justify-between items-center mb-5">
          <h3 className="text-xl font-bold">Recent Notices</h3>
          <span className="text-sm text-slate-500">
            {filteredNotices.length} results
          </span>
        </div>

        <div className="space-y-4">
          {filteredNotices.map((notice) => {
            const urgency = getUrgency(notice.deadline);
            const days = getDaysLeft(notice.deadline);

            return (
              <div
                key={notice.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 md:p-6 hover:border-slate-600 transition"
              >
                <div className="flex flex-col md:flex-row justify-between gap-4">
                  <div className="flex gap-4">
                    <div className="bg-blue-500/10 p-3 rounded-xl h-fit">
                      <FileText className="text-blue-400" size={22} />
                    </div>

                    <div>
                      <h4 className="font-semibold text-lg">
                        {notice.title}
                      </h4>
                      <p className="text-slate-400 text-sm mt-2 flex items-center gap-2">
                        <Users size={15} />
                        {notice.audience}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`border rounded-full px-4 py-1 text-xs h-fit w-fit ${urgencyStyle(urgency)}`}
                  >
                    {urgency}
                  </span>
                </div>

                <div className="border-t border-slate-800 mt-5 pt-4 flex flex-wrap justify-between items-center gap-4">
                  <div className="text-sm text-slate-400 flex items-center gap-2">
                    <CalendarDays size={17} />
                    Deadline: {notice.deadline}
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="text-sm text-slate-400">
                      {days < 0
                        ? `${Math.abs(days)} days overdue`
                        : days === 0
                        ? "Due today"
                        : `${days} days left`}
                    </span>

                    <button
                      onClick={() => setSelectedNotice(notice)}
                      className="text-blue-400 hover:text-blue-300 font-semibold text-sm"
                    >
                      View Details →
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {filteredNotices.length === 0 && (
            <div className="bg-slate-900 rounded-2xl p-10 text-center border border-slate-800">
              <Search className="mx-auto text-slate-500 mb-3" size={32} />
              <h4 className="font-semibold">No notices found</h4>
              <p className="text-slate-400 text-sm mt-2">
                Try another search or change your filter.
              </p>
            </div>
          )}
        </div>

        <p className="text-slate-600 text-xs mt-8">
          {expiredCount} expired notices · Demo data · AWS integration pending
        </p>
      </section>

      {/* Notice details modal */}
      {selectedNotice && (
        <div
          className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
          onClick={() => setSelectedNotice(null)}
        >
          <div
            className="bg-slate-900 border border-slate-700 rounded-2xl p-7 max-w-lg w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start mb-6">
              <h3 className="text-xl font-bold">Notice Details</h3>
              <button
                onClick={() => setSelectedNotice(null)}
                className="text-slate-400 hover:text-white"
              >
                <X size={22} />
              </button>
            </div>

            <h4 className="text-lg font-semibold mb-4">
              {selectedNotice.title}
            </h4>

            <p className="text-slate-400 text-sm mb-4">
              {selectedNotice.summary}
            </p>

            <div className="space-y-3 text-sm">
              <p>
                <span className="text-slate-500">Deadline: </span>
                {selectedNotice.deadline}
              </p>
              <p>
                <span className="text-slate-500">Audience: </span>
                {selectedNotice.audience}
              </p>
              <p>
                <span className="text-slate-500">Required action: </span>
                {selectedNotice.action}
              </p>
            </div>

            <button
              onClick={() => setSelectedNotice(null)}
              className="w-full bg-blue-600 hover:bg-blue-700 rounded-xl py-3 mt-7 font-semibold"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
