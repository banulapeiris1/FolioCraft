"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { FolioCraftLogo } from "@/components/landing/icons";
import AppHeader from "@/components/layout/AppHeader";
import PortfolioForm from "@/components/portfolio/PortfolioForm";
import { SparklesIcon } from "@/components/portfolio/PortfolioIcons";
import { createPortfolio, ApiError } from "@/lib/api";
import { PortfolioFormData } from "@/types/portfolio";

export default function CreatePortfolioPage() {
  const router = useRouter();
  const { user, token, isLoading, isAuthenticated, logout } = useAuth();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading || !isAuthenticated || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#faf9fd]">
        <div className="flex flex-col items-center gap-4 animate-pulse">
          <FolioCraftLogo className="w-12 h-12 rounded-xl shadow-md" />
          <div className="text-center">
            <h2 className="text-sm font-semibold text-[#0f172a] tracking-tight">
              Loading Portfolio Studio...
            </h2>
            <p className="text-xs text-[#94a3b8] mt-0.5">
              Verifying credentials
            </p>
          </div>
        </div>
      </div>
    );
  }

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  const handleCreate = async (formData: PortfolioFormData) => {
    if (!token) {
      setServerError("Your session has expired. Please log in again.");
      router.replace("/login");
      return;
    }

    setIsSubmitting(true);
    setServerError(null);
    setServerFieldErrors({});
    setSuccessMessage(null);

    try {
      const response = await createPortfolio(formData, token);
      setSuccessMessage("Portfolio created successfully! Redirecting to editor...");
      router.push(`/portfolio/edit/${response.portfolio.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setServerError("Your session has expired. Please log in again.");
          router.replace("/login");
          return;
        }
        if (err.status === 409) {
          setServerFieldErrors({ username: "Username is already taken" });
          setServerError("Username is already taken. Please choose a different portfolio handle.");
          return;
        }
        if (err.status === 400) {
          setServerError(err.message || "Invalid portfolio information provided.");
          return;
        }
        setServerError(err.message || "An unexpected server error occurred. Please try again.");
      } else {
        setServerError("Unable to connect to the server. Please check your internet connection.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9fd] selection:bg-[#f3f0ff] selection:text-[#6e56cf]">
      {/* Top Navbar (Phase 15.4: shared AppHeader). Below md only the logo
          (links to the dashboard) and the current page show; name + Log out
          sit inline from sm and in the account menu on phones. */}
      <AppHeader
        breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "New Portfolio" }]}
        homeHref="/dashboard"
        homeLabel="FolioCraft Dashboard"
        user={{ name: user.name, email: user.email }}
        onLogout={handleLogout}
        accountInlineFrom="sm"
        width="5xl"
      />

      {/* Main Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-12">
        {/* Page Header */}
        <div className="mb-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f3f0ff] border border-[#dcd3f8] text-xs font-semibold text-[#6e56cf] uppercase tracking-wider mb-3">
            <SparklesIcon className="w-3.5 h-3.5" />
            <span>Portfolio Setup</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0f172a]">
            Create Your Portfolio
          </h1>
          <p className="mt-1.5 text-sm text-[#64748b] max-w-2xl">
            Configure your basic professional information, contact channels, public URL handle, and visual theme.
          </p>
        </div>

        {/* Success Feedback Banner */}
        {successMessage && (
          <div className="mb-6 rounded-2xl bg-emerald-50 border border-emerald-200 p-4 animate-fadeIn flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <p className="text-sm font-semibold text-emerald-900">{successMessage}</p>
          </div>
        )}

        {/* Portfolio Form in Create Mode */}
        <PortfolioForm
          mode="create"
          token={token}
          initialData={{
            name: user.name || "",
            email: user.email || "",
            template: "modern",
          }}
          isSubmitting={isSubmitting}
          serverError={serverError}
          serverFieldErrors={serverFieldErrors}
          onSubmit={handleCreate}
          onCancel={() => router.push("/dashboard")}
        />
      </main>
    </div>
  );
}
