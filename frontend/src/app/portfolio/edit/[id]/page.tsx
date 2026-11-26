"use client";

import React, { useEffect, useState, use, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { FolioCraftLogo } from "@/components/landing/icons";
import PortfolioForm from "@/components/portfolio/PortfolioForm";
import ProjectManager from "@/components/project/ProjectManager";
import SkillManager from "@/components/skill/SkillManager";
import ExperienceManager from "@/components/experience/ExperienceManager";
import CvUploadManager from "@/components/cv/CvUploadManager";
import {
  BriefcaseIcon,
  AlertCircleIcon,
  CheckCircleIcon,
  FolderGit2Icon,
  SparklesIcon,
  FileTextIcon,
  ExternalLinkIcon,
} from "@/components/portfolio/PortfolioIcons";
import {
  getPortfolio,
  updatePortfolio,
  getProjects,
  getSkills,
  getExperiences,
  getPublicPortfolioUrl,
  ApiError,
} from "@/lib/api";
import { Portfolio, PortfolioFormData } from "@/types/portfolio";
import { Project } from "@/types/project";
import { Skill } from "@/types/skill";
import { Experience } from "@/types/experience";
import { PortfolioViewData, mapDraftToPortfolioViewData } from "@/templates/types";
import {
  EyeIcon,
  ColumnsIcon,
  PencilIcon,
} from "@/components/portfolio/PortfolioIcons";
import { PreviewShell } from "@/components/portfolio/PreviewShell";
import { normalizeAnimationStyle } from "@/templates/motion/motionConfig";
import PublishModal from "@/components/portfolio/PublishModal";
import {
  EDITOR_TABS,
  EDITOR_TABPANEL_ID,
  editorTabId,
  getEditorPanelClasses,
  getNextTabIndex,
  type EditorTabKey,
} from "@/lib/editorLayout";

/** Icon per editor section tab. */
const TAB_ICONS: Record<EditorTabKey, React.ComponentType<{ className?: string }>> = {
  profile: BriefcaseIcon,
  projects: FolderGit2Icon,
  skills: SparklesIcon,
  experience: BriefcaseIcon,
  cv: FileTextIcon,
};

/** 44px touch targets + visible keyboard focus for compact header controls. */
const HEADER_CONTROL = "pointer-coarse:min-h-11 pointer-coarse:min-w-11 justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] focus-visible:ring-offset-2";

export default function EditPortfolioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const portfolioId = resolvedParams.id;

  const router = useRouter();
  const { user, token, isLoading, isAuthenticated, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<EditorTabKey>("profile");
  const tabRefs = useRef<Partial<Record<EditorTabKey, HTMLButtonElement | null>>>({});
  const [layoutMode, setLayoutMode] = useState<"split" | "editor" | "preview">("split");
  const [mobileActiveView, setMobileActiveView] = useState<"editor" | "preview">("editor");
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [currentDraft, setCurrentDraft] = useState<PortfolioFormData | null>(null);
  const [isLoadingPortfolio, setIsLoadingPortfolio] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverFieldErrors, setServerFieldErrors] = useState<Record<string, string>>({});
  const [successFeedback, setSuccessFeedback] = useState<string | null>(null);

  // Authentication guard
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isLoading, isAuthenticated, router]);

  // Read URL tab query parameter if present
  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      const tabParam = urlParams.get("tab");
      if (tabParam === "projects" || tabParam === "skills" || tabParam === "profile" || tabParam === "experience" || tabParam === "cv" || tabParam === "cv-import") {
        queueMicrotask(() => {
          setActiveTab(tabParam === "cv-import" ? "cv" : (tabParam as "profile" | "projects" | "skills" | "experience" | "cv"));
        });
      }
    }
  }, []);

  // Fetch existing portfolio data on load
  useEffect(() => {
    let isMounted = true;
    if (!token || !portfolioId) {
      return;
    }

    const loadPortfolio = async () => {
      setIsLoadingPortfolio(true);
      setFetchError(null);

      try {
        const [portfolioRes, projectsRes, skillsRes, experiencesRes] = await Promise.all([
          getPortfolio(portfolioId, token),
          getProjects(portfolioId, token).catch(() => ({ projects: [] })),
          getSkills(portfolioId, token).catch(() => ({ skills: [] })),
          getExperiences(portfolioId, token).catch(() => ({ experience: [], experiences: [] })),
        ]);
        if (isMounted) {
          const loadedPort = portfolioRes.portfolio;
          setPortfolio(loadedPort);
          setProjects(projectsRes.projects || []);
          setSkills(skillsRes.skills || []);
          const exps = ("experiences" in experiencesRes && Array.isArray(experiencesRes.experiences))
            ? experiencesRes.experiences
            : ("experience" in experiencesRes && Array.isArray(experiencesRes.experience))
            ? experiencesRes.experience
            : [];
          setExperiences(exps);
          setCurrentDraft({
            name: loadedPort.name,
            title: loadedPort.title,
            about: loadedPort.about || "",
            email: loadedPort.email || "",
            phone: loadedPort.phone || "",
            location: loadedPort.location || "",
            profileImageUrl: loadedPort.profileImageUrl || "",
            socialLinks: loadedPort.socialLinks || {},
            username: loadedPort.username,
            template: loadedPort.template || "modern",
            animationStyle: normalizeAnimationStyle(loadedPort.animationStyle),
          });
        }
      } catch (err) {
        if (isMounted) {
          if (err instanceof ApiError) {
            if (err.status === 404) {
              setFetchError("Portfolio not found. It may have been deleted or you do not have permission to view it.");
            } else if (err.status === 401) {
              setFetchError("Your session has expired. Please log in again.");
              router.replace("/login");
            } else {
              setFetchError(err.message || "Failed to load portfolio details.");
            }
          } else {
            setFetchError("Unable to connect to the server. Please check your internet connection.");
          }
        }
      } finally {
        if (isMounted) {
          setIsLoadingPortfolio(false);
        }
      }
    };

    void loadPortfolio();

    return () => {
      isMounted = false;
    };
  }, [portfolioId, token, router]);

  const initialData: Partial<PortfolioFormData> = useMemo(() => {
    return portfolio
      ? {
          name: portfolio.name,
          title: portfolio.title,
          about: portfolio.about || "",
          email: portfolio.email || "",
          phone: portfolio.phone || "",
          location: portfolio.location || "",
          profileImageUrl: portfolio.profileImageUrl || "",
          socialLinks: portfolio.socialLinks || {},
          username: portfolio.username,
          template: portfolio.template || "modern",
          animationStyle: normalizeAnimationStyle(portfolio.animationStyle),
        }
      : {};
  }, [portfolio]);

  const handleDraftChange = useCallback((draft: PortfolioFormData) => {
    setCurrentDraft(draft);
  }, []);

  // Reload collections after a CV import created items on the server.
  // On failure, keep the current lists rather than clearing them.
  const refreshCollections = useCallback(async () => {
    if (!token) return;
    const [projectsRes, skillsRes, experiencesRes] = await Promise.all([
      getProjects(portfolioId, token).catch(() => null),
      getSkills(portfolioId, token).catch(() => null),
      getExperiences(portfolioId, token).catch(() => null),
    ]);
    if (projectsRes) setProjects(projectsRes.projects || []);
    if (skillsRes) setSkills(skillsRes.skills || []);
    if (experiencesRes) {
      setExperiences(experiencesRes.experiences || experiencesRes.experience || []);
    }
  }, [portfolioId, token]);

  const liveViewData: PortfolioViewData = useMemo(() => {
    return mapDraftToPortfolioViewData(currentDraft || initialData, {
      projects,
      skills,
      experiences,
    });
  }, [currentDraft, initialData, projects, skills, experiences]);

  if (isLoading || !isAuthenticated || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#faf9fd]">
        <div className="flex flex-col items-center gap-4 animate-pulse">
          <FolioCraftLogo className="w-12 h-12 rounded-xl shadow-md" />
          <div className="text-center">
            <h2 className="text-sm font-semibold text-[#0f172a] tracking-tight">
              Loading Portfolio Editor...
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

  const handleUpdate = async (formData: PortfolioFormData) => {
    if (!token) {
      setServerError("Your session has expired. Please log in again.");
      router.replace("/login");
      return;
    }

    setIsSubmitting(true);
    setServerError(null);
    setServerFieldErrors({});
    setSuccessFeedback(null);

    try {
      const response = await updatePortfolio(portfolioId, formData, token);
      setPortfolio(response.portfolio);
      setCurrentDraft({
        name: response.portfolio.name,
        title: response.portfolio.title,
        about: response.portfolio.about || "",
        email: response.portfolio.email || "",
        phone: response.portfolio.phone || "",
        location: response.portfolio.location || "",
        profileImageUrl: response.portfolio.profileImageUrl || "",
        socialLinks: response.portfolio.socialLinks || {},
        username: response.portfolio.username,
        template: response.portfolio.template || "modern",
        animationStyle: normalizeAnimationStyle(response.portfolio.animationStyle),
      });
      setSuccessFeedback("Changes saved successfully!");
      window.scrollTo({ top: 0, behavior: "smooth" });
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
        if (err.status === 404) {
          setServerError("Portfolio not found. It may have been deleted.");
          return;
        }
        if (err.status === 400) {
          setServerError(err.message || "Invalid update data provided.");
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

  // Section tabs: WAI-ARIA tabs with automatic activation (arrow keys / Home / End).
  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const next = getNextTabIndex(index, event.key, EDITOR_TABS.length);
    if (next === null) return;
    event.preventDefault();
    const key = EDITOR_TABS[next]!.key;
    setActiveTab(key);
    tabRefs.current[key]?.focus();
  };

  const renderEditorContent = () => (
    <div className="@container">
      {/* Page Header (follows the editor panel width, not the viewport) */}
      <div className="mb-6 flex flex-col @xl:flex-row @xl:items-center @xl:justify-between gap-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f3f0ff] border border-[#dcd3f8] text-xs font-semibold text-[#6e56cf] uppercase tracking-wider mb-3">
            {activeTab === "profile" ? (
              <>
                <BriefcaseIcon className="w-3.5 h-3.5" />
                <span>Portfolio Settings</span>
              </>
            ) : activeTab === "projects" ? (
              <>
                <FolderGit2Icon className="w-3.5 h-3.5" />
                <span>Project Management</span>
              </>
            ) : activeTab === "skills" ? (
              <>
                <SparklesIcon className="w-3.5 h-3.5" />
                <span>Skills Management</span>
              </>
            ) : activeTab === "experience" ? (
              <>
                <BriefcaseIcon className="w-3.5 h-3.5" />
                <span>Experience Management</span>
              </>
            ) : (
              <>
                <FileTextIcon className="w-3.5 h-3.5" />
                <span>CV Import &amp; Parsing</span>
              </>
            )}
          </div>
          <h1 className="text-2xl @2xl:text-3xl font-extrabold tracking-tight text-[#0f172a] break-words">
            {activeTab === "profile"
              ? "Edit Portfolio Information"
              : activeTab === "projects"
              ? "Manage Projects"
              : activeTab === "skills"
              ? "Manage Skills"
              : activeTab === "experience"
              ? "Manage Work Experience"
              : "Import from CV"}
          </h1>
          <p className="mt-1.5 text-sm text-[#64748b] max-w-2xl">
            {activeTab === "profile"
              ? "Modify your personal profile, contact channels, public handle, and template theme."
              : activeTab === "projects"
              ? "Showcase your best engineering work, web apps, and open-source contributions."
              : activeTab === "skills"
              ? "Highlight your technical proficiencies, frameworks, libraries, and tools."
              : activeTab === "experience"
              ? "Detail your employment history, career roles, and professional achievements."
              : "Upload your CV in PDF format to parse and extract your profile info, experience, education, skills, and projects."}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 self-start @xl:self-auto">
          <Link
            href={`/portfolio/templates?id=${encodeURIComponent(portfolioId)}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-9 whitespace-nowrap rounded-xl text-xs font-semibold text-[#6e56cf] bg-[#f3f0ff] hover:bg-[#eae4fc] border border-[#dcd3f8] transition-all hover:shadow-xs pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] focus-visible:ring-offset-2"
          >
            <SparklesIcon className="w-3.5 h-3.5" />
            <span>Browse Templates</span>
          </Link>
          <div className="hidden @2xl:block whitespace-nowrap text-xs font-mono text-[#64748b] bg-white border border-[#eae6f5] px-3 py-1.5 rounded-xl">
            ID: {portfolioId}
          </div>
        </div>
      </div>

      {/* Section Switcher Tabs (WAI-ARIA tablist; scrolls sideways when narrow) */}
      <div
        role="tablist"
        aria-label="Portfolio sections"
        className="flex items-center gap-2 border-b border-[#eae6f5] pb-3 mb-6 overflow-x-auto -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {EDITOR_TABS.map(({ key, label }, index) => {
          const Icon = TAB_ICONS[key];
          const selected = activeTab === key;
          return (
            <button
              key={key}
              ref={(node) => {
                tabRefs.current[key] = node;
              }}
              type="button"
              role="tab"
              id={editorTabId(key)}
              aria-selected={selected}
              aria-controls={EDITOR_TABPANEL_ID}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveTab(key)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={`px-4 py-2 min-h-11 sm:min-h-9 pointer-coarse:min-h-11 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] focus-visible:ring-offset-2 ${
                selected
                  ? "bg-[#6e56cf] text-white shadow-sm shadow-[#6e56cf]/25"
                  : "bg-white text-[#64748b] hover:text-[#0f172a] border border-[#eae6f5] hover:bg-[#faf9fd]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Success Feedback Alert */}
      {successFeedback && (
        <div role="status" className="mb-6 rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <CheckCircleIcon className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            <p className="text-sm font-semibold text-emerald-900">
              {successFeedback}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSuccessFeedback(null)}
            className="shrink-0 -my-2 px-2 min-h-10 pointer-coarse:min-h-11 rounded-lg text-xs font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Active Section Content */}
      <div role="tabpanel" id={EDITOR_TABPANEL_ID} aria-labelledby={editorTabId(activeTab)}>
      {activeTab === "profile" ? (
        <PortfolioForm
          mode="edit"
          token={token}
          portfolioId={portfolioId}
          initialData={currentDraft ?? initialData}
          isSubmitting={isSubmitting}
          serverError={serverError}
          serverFieldErrors={serverFieldErrors}
          onChange={handleDraftChange}
          onSubmit={handleUpdate}
          onCancel={() => router.push("/dashboard")}
        />
      ) : activeTab === "projects" ? (
        <ProjectManager
          portfolioId={portfolioId}
          initialProjects={projects}
          onProjectsChange={setProjects}
        />
      ) : activeTab === "skills" ? (
        <SkillManager
          portfolioId={portfolioId}
          initialSkills={skills}
          onSkillsChange={setSkills}
        />
      ) : activeTab === "experience" ? (
        <ExperienceManager
          portfolioId={portfolioId}
          initialExperiences={experiences}
          onExperiencesChange={setExperiences}
        />
      ) : (
        <CvUploadManager
          portfolioId={portfolioId}
          portfolio={portfolio}
          onProfileUpdated={(updated) => {
            setPortfolio(updated);
            setCurrentDraft({
              name: updated.name,
              title: updated.title,
              about: updated.about || "",
              email: updated.email || "",
              phone: updated.phone || "",
              location: updated.location || "",
              profileImageUrl: updated.profileImageUrl || "",
              socialLinks: updated.socialLinks || {},
              username: updated.username,
              template: updated.template || "modern",
              animationStyle: normalizeAnimationStyle(updated.animationStyle),
            });
            setSuccessFeedback("CV profile data has been imported into your portfolio form. Review and save your changes.");
          }}
          onNavigateTab={(tab) => setActiveTab(tab)}
          onCollectionsImported={() => void refreshCollections()}
        />
      )}
      </div>
    </div>
  );

  const renderPreviewContent = (className?: string, shellClassName?: string) => (
    <section
      data-testid="live-preview-section"
      className={`flex flex-col ${className || ""}`}
      aria-label="Live Portfolio Preview"
    >
      <div data-testid="live-preview-container" className="flex-1">
        <PreviewShell
          data={liveViewData}
          templateId={liveViewData.template}
          portfolioId={portfolioId}
          className={shellClassName}
          onTemplateChange={(selectedTpl) => {
            handleDraftChange({
              ...(currentDraft || initialData),
              name: (currentDraft || initialData).name || "",
              title: (currentDraft || initialData).title || "",
              username: (currentDraft || initialData).username || "",
              template: selectedTpl,
            });
          }}
        />
      </div>
    </section>
  );

  const panels = getEditorPanelClasses(layoutMode, mobileActiveView);

  return (
    <div className="min-h-screen flex flex-col bg-[#faf9fd] selection:bg-[#f3f0ff] selection:text-[#6e56cf]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 w-full bg-white/85 backdrop-blur-md border-b border-[#eae6f5]">
        <div className="max-w-[1720px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Breadcrumb: the only flexible part of the row (truncates). Below xl only
              the logo (links to the dashboard) and the current page show, so the
              header never collides with the layout and publish controls (Phase 15.5). */}
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Link
              href="/dashboard"
              className="flex shrink-0 items-center justify-center gap-2.5 group min-h-11 min-w-11 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf]"
              aria-label="FolioCraft Dashboard"
            >
              <FolioCraftLogo className="w-8 h-8 rounded-lg shadow-sm transition-transform group-hover:scale-105" />
              <span className="hidden xl:inline text-xl font-bold tracking-tight text-[#0f172a] font-sans">
                Folio<span className="text-[#6e56cf]">Craft</span>
              </span>
            </Link>
            <span className="hidden xl:inline text-[#cbd5e1] font-light">/</span>
            <Link
              href="/dashboard"
              className="hidden xl:inline-flex items-center min-h-6 rounded-sm text-xs font-semibold text-[#64748b] hover:text-[#0f172a] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf]"
            >
              Dashboard
            </Link>
            <span className="text-[#cbd5e1] font-light">/</span>
            <span aria-current="page" className="truncate text-xs font-semibold text-[#6e56cf]">
              Edit Portfolio
            </span>
          </div>

          {/* Layout View Mode Controls (Desktop / Tablet) */}
          <div
            role="group"
            aria-label="Editor and preview layout"
            className="hidden lg:flex shrink-0 items-center bg-[#f8f7fd] p-1 rounded-xl border border-[#eae6f5]"
          >
            <button
              type="button"
              aria-label="Split view layout"
              aria-pressed={layoutMode === "split"}
              onClick={() => setLayoutMode("split")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 pointer-coarse:min-h-10 rounded-lg text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] ${
                layoutMode === "split"
                  ? "bg-white text-[#6e56cf] shadow-xs"
                  : "text-[#64748b] hover:text-[#0f172a]"
              }`}
            >
              <ColumnsIcon className="w-3.5 h-3.5" />
              <span>Split</span>
            </button>
            <button
              type="button"
              aria-label="Editor only layout"
              aria-pressed={layoutMode === "editor"}
              onClick={() => setLayoutMode("editor")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 pointer-coarse:min-h-10 rounded-lg text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] ${
                layoutMode === "editor"
                  ? "bg-white text-[#6e56cf] shadow-xs"
                  : "text-[#64748b] hover:text-[#0f172a]"
              }`}
            >
              <PencilIcon className="w-3.5 h-3.5" />
              <span>Editor</span>
            </button>
            <button
              type="button"
              aria-label="Preview only layout"
              aria-pressed={layoutMode === "preview"}
              onClick={() => setLayoutMode("preview")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 pointer-coarse:min-h-10 rounded-lg text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] ${
                layoutMode === "preview"
                  ? "bg-white text-[#6e56cf] shadow-xs"
                  : "text-[#64748b] hover:text-[#0f172a]"
              }`}
            >
              <EyeIcon className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
          </div>

          {/* Publishing & Live Portfolio Actions */}
          {portfolio && (
            <div className="flex shrink-0 items-center gap-2">
              {portfolio.published ? (
                <>
                  <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Published
                  </span>
                  <a
                    href={getPublicPortfolioUrl(portfolio.username)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#0f172a] bg-white hover:bg-[#f8f7fd] border border-[#eae6f5] transition-all ${HEADER_CONTROL}`}
                    title="Open live published portfolio in new tab"
                    aria-label="View Live (opens in new tab)"
                  >
                    <ExternalLinkIcon className="w-3.5 h-3.5 text-[#6e56cf]" />
                    <span className="hidden sm:inline lg:hidden xl:inline">View Live</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setIsPublishModalOpen(true)}
                    aria-label="Live Settings"
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#6e56cf] bg-[#f3f0ff] hover:bg-[#eae4fc] border border-[#dcd3f8] transition-all cursor-pointer ${HEADER_CONTROL}`}
                  >
                    <SparklesIcon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline lg:hidden xl:inline">Live Settings</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsPublishModalOpen(true)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-[#6e56cf] hover:bg-[#5d46be] shadow-sm shadow-[#6e56cf]/25 transition-all cursor-pointer ${HEADER_CONTROL}`}
                >
                  <SparklesIcon className="w-3.5 h-3.5" />
                  <span>Publish</span>
                </button>
              )}
            </div>
          )}

          <div className="flex shrink-0 items-center gap-3">
            {/* The name chip shows from lg; below that the signed-in user is announced to assistive tech and shown on hover of Log out. */}
            <div className="hidden xl:flex max-w-[12rem] items-center gap-2 px-3 py-1.5 rounded-xl bg-[#f8f7fd] border border-[#eae6f5] text-xs">
              <span className="w-2 h-2 rounded-full bg-[#10b981]" />
              <span className="truncate font-semibold text-[#0f172a]">{user.name}</span>
            </div>
            <span className="sr-only xl:hidden">Signed in as {user.name}</span>
            <button
              type="button"
              onClick={handleLogout}
              title={`Signed in as ${user.name}`}
              className={`whitespace-nowrap text-xs font-semibold text-[#64748b] hover:text-[#dc2626] px-3.5 py-2 rounded-xl border border-[#eae6f5] hover:border-[#fecaca] hover:bg-[#fef2f2] transition-colors cursor-pointer ${HEADER_CONTROL}`}
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className={`flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 ${panels.main}`}>
        {/* Loading State */}
        {isLoadingPortfolio ? (
          <div className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-[#eae6f5] shadow-xs">
            <div className="w-10 h-10 border-3 border-[#6e56cf]/20 border-t-[#6e56cf] rounded-full animate-spin mb-4" />
            <h3 className="text-base font-bold text-[#0f172a]">
              Loading Portfolio Details...
            </h3>
            <p className="text-xs text-[#64748b] mt-1">
              Retrieving your saved portfolio information from FolioCraft.
            </p>
          </div>
        ) : fetchError ? (
          /* Error State */
          <div className="bg-white rounded-3xl border border-rose-200 p-8 sm:p-10 shadow-sm text-center max-w-lg mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mx-auto mb-4">
              <AlertCircleIcon className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-[#0f172a] mb-2">
              Unable to Load Portfolio
            </h3>
            <p className="text-sm text-[#64748b] mb-6 leading-relaxed">
              {fetchError}
            </p>
            <div className="flex items-center justify-center gap-3">
              <Link
                href="/dashboard"
                className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-[#6e56cf] hover:bg-[#5d46be] shadow-sm transition-all"
              >
                Back to Dashboard
              </Link>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#475569] bg-[#f8f7fd] hover:bg-[#f1edf9] border border-[#eae6f5] transition-colors"
              >
                Try Again
              </button>
            </div>
          </div>
        ) : (
          /* Loaded Form Content */
          <>
            {/* Phone/tablet view switcher (< lg). From lg the header's Split /
                Editor / Preview group takes over; see lib/editorLayout.ts. */}
            <div
              role="group"
              aria-label="Show editor or preview"
              className="flex lg:hidden items-center justify-center p-1 bg-[#f3f0ff] rounded-xl border border-[#dcd3f8] mb-6"
            >
              {(["editor", "preview"] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  aria-pressed={mobileActiveView === view}
                  onClick={() => setMobileActiveView(view)}
                  className={`flex-1 py-2 min-h-11 sm:min-h-10 pointer-coarse:min-h-11 rounded-lg text-xs font-semibold text-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] ${
                    mobileActiveView === view
                      ? "bg-white text-[#6e56cf] shadow-xs"
                      : "text-[#64748b]"
                  }`}
                >
                  {view === "editor" ? "Editor Form" : "Live Preview"}
                </button>
              ))}
            </div>

            {/* Both panels stay mounted; visibility follows the single layout model,
                so switching never remounts the preview. */}
            <div className={panels.container}>
              <div className={panels.editor}>{renderEditorContent()}</div>
              <div className={panels.preview}>
                {renderPreviewContent(undefined, panels.previewShell)}
              </div>
            </div>
          </>
        )}
      </main>
      {/* Publishing & Public URL Modal */}
      {isPublishModalOpen && portfolio && token && (
        <PublishModal
          isOpen={isPublishModalOpen}
          portfolio={portfolio}
          token={token}
          onClose={() => setIsPublishModalOpen(false)}
          onPortfolioUpdated={(updatedPortfolio: Portfolio) => {
            setPortfolio(updatedPortfolio);
            setCurrentDraft((prev) =>
              prev
                ? {
                    ...prev,
                    username: updatedPortfolio.username,
                    template: updatedPortfolio.template,
                  }
                : null
            );
          }}
        />
      )}
    </div>
  );
}

