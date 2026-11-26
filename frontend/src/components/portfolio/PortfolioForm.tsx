"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  PortfolioFormData,
  PortfolioFormErrors,
  PortfolioTemplateId,
} from "@/types/portfolio";
import {
  UserIcon,
  MailIcon,
  ImageIcon,
  GlobeIcon,
  SparklesIcon,
  AlertCircleIcon,
  CheckCircleIcon,
  Loader2Icon,
} from "./PortfolioIcons";
import TemplateSelector from "./TemplateSelector";
import AnimationStyleSelector from "./AnimationStyleSelector";
import { normalizeAnimationStyle } from "@/templates/motion/motionConfig";
import { checkUsernameAvailability, ApiError } from "@/lib/api";

export interface PortfolioFormProps {
  mode: "create" | "edit";
  portfolioId?: string;
  initialData?: Partial<PortfolioFormData>;
  onSubmit?: (data: PortfolioFormData) => void;
  onCancel?: () => void;
  isSubmitting?: boolean;
  serverError?: string | null;
  serverFieldErrors?: Record<string, string>;
  onChange?: (draft: PortfolioFormData) => void;
  token?: string | null;
}

function getInitialFormData(initialData: Partial<PortfolioFormData> = {}): PortfolioFormData {
  return {
    name: initialData.name || "",
    title: initialData.title || "",
    about: initialData.about || "",
    email: initialData.email || "",
    phone: initialData.phone || "",
    location: initialData.location || "",
    profileImageUrl: initialData.profileImageUrl || "",
    socialLinks: {
      github: initialData.socialLinks?.github || "",
      linkedin: initialData.socialLinks?.linkedin || "",
      twitter: initialData.socialLinks?.twitter || "",
      website: initialData.socialLinks?.website || "",
      ...(initialData.socialLinks || {}),
    },
    username: initialData.username || "",
    template: initialData.template || "modern",
    animationStyle: normalizeAnimationStyle(initialData.animationStyle),
  };
}

export default function PortfolioForm({
  mode,
  portfolioId,
  initialData = {},
  onSubmit,
  onCancel,
  isSubmitting = false,
  serverError = null,
  serverFieldErrors = {},
  onChange,
  token,
}: PortfolioFormProps) {
  const [prevInitialData, setPrevInitialData] = useState(initialData);
  const [formData, setFormData] = useState<PortfolioFormData>(() =>
    getInitialFormData(initialData)
  );

  // Sync state if initialData object reference changes
  if (initialData !== prevInitialData) {
    setPrevInitialData(initialData);
    setFormData(getInitialFormData(initialData));
  }

  const [errors, setErrors] = useState<PortfolioFormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [imageLoadError, setImageLoadError] = useState(false);

  const [availabilityStatus, setAvailabilityStatus] = useState<
    "idle" | "checking" | "available" | "unavailable"
  >("idle");
  const [availabilityMessage, setAvailabilityMessage] = useState<string | null>(null);

  // Debounced username availability checker
  useEffect(() => {
    const timer = setTimeout(async () => {
      const raw = formData.username || "";
      const trimmed = raw.trim().toLowerCase();

      // Check basic syntax
      if (!trimmed || !/^[a-zA-Z0-9_-]+$/.test(trimmed) || trimmed.length < 3 || trimmed.length > 50) {
        setAvailabilityStatus("idle");
        setAvailabilityMessage(null);
        return;
      }

      // In edit mode, if identical to initial username, it belongs to this portfolio
      if (initialData?.username && trimmed === initialData.username.trim().toLowerCase()) {
        setAvailabilityStatus("available");
        setAvailabilityMessage("Current username for this portfolio");
        return;
      }

      setAvailabilityStatus("checking");
      setAvailabilityMessage(null);

      try {
        const res = await checkUsernameAvailability(trimmed, token, portfolioId);
        if (res.available) {
          setAvailabilityStatus("available");
          setAvailabilityMessage(res.message || "Username is available");
        } else {
          setAvailabilityStatus("unavailable");
          setAvailabilityMessage(res.message || "Username is already taken or reserved");
        }
      } catch (err) {
        if (err instanceof ApiError && (err.status === 409 || err.status === 400)) {
          setAvailabilityStatus("unavailable");
          setAvailabilityMessage(err.message);
        } else {
          setAvailabilityStatus("idle");
          setAvailabilityMessage(null);
        }
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [formData.username, initialData?.username, token, portfolioId]);

  const validateField = (name: keyof PortfolioFormData, value: unknown): string | undefined => {
    switch (name) {
      case "name":
        if (!value || typeof value !== "string" || !value.trim()) {
          return "Full name is required";
        }
        if (value.trim().length > 100) {
          return "Name cannot exceed 100 characters";
        }
        return undefined;

      case "title":
        if (!value || typeof value !== "string" || !value.trim()) {
          return "Professional title is required";
        }
        if (value.trim().length > 100) {
          return "Title cannot exceed 100 characters";
        }
        return undefined;

      case "username":
        if (!value || typeof value !== "string" || !value.trim()) {
          return "Portfolio username is required";
        }
        // Mirrors backend validateUsername (PUB-06D / D5); reserved names are
        // enforced server-side and surfaced via the availability check.
        if (value.trim().length < 3) {
          return "Username must be at least 3 characters long";
        }
        if (value.trim().length > 50) {
          return "Username cannot exceed 50 characters";
        }
        if (!/^[a-zA-Z0-9_-]+$/.test(value.trim())) {
          return "Username can only contain letters, numbers, hyphens (-), and underscores (_)";
        }
        return undefined;

      case "email":
        if (value && typeof value === "string" && value.trim()) {
          const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
          if (!emailRegex.test(value.trim())) {
            return "Please enter a valid email address";
          }
        }
        return undefined;

      default:
        return undefined;
    }
  };

  const handleChange = (
    field: keyof PortfolioFormData,
    value: string
  ) => {
    if (field === "profileImageUrl") {
      setImageLoadError(false);
    }
    const updated: PortfolioFormData = {
      ...formData,
      [field]: value,
    };
    setFormData(updated);
    onChange?.(updated);

    if (touched[field]) {
      const err = validateField(field, value);
      setErrors((prev) => ({
        ...prev,
        [field]: err,
      }));
    }
  };

  const handleSocialChange = (platform: string, value: string) => {
    const updated: PortfolioFormData = {
      ...formData,
      socialLinks: {
        ...formData.socialLinks,
        [platform]: value,
      },
    };
    setFormData(updated);
    onChange?.(updated);
  };

  const handleBlur = (field: keyof PortfolioFormData) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateField(field, formData[field]);
    setErrors((prev) => ({
      ...prev,
      [field]: err,
    }));
  };

  const validateForm = (): boolean => {
    const newErrors: PortfolioFormErrors = {};

    const nameErr = validateField("name", formData.name);
    if (nameErr) newErrors.name = nameErr;

    const titleErr = validateField("title", formData.title);
    if (titleErr) newErrors.title = titleErr;

    const usernameErr = validateField("username", formData.username);
    if (usernameErr) newErrors.username = usernameErr;

    const emailErr = validateField("email", formData.email);
    if (emailErr) newErrors.email = emailErr;

    setErrors(newErrors);
    setTouched({
      name: true,
      title: true,
      username: true,
      email: true,
      about: true,
      phone: true,
      location: true,
      profileImageUrl: true,
    });

    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      // Scroll to top error if invalid
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (availabilityStatus === "unavailable") {
      setErrors((prev) => ({
        ...prev,
        username: availabilityMessage || "Username is already taken or reserved",
      }));
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    // Clean up empty social link keys
    const cleanedSocialLinks: Record<string, string> = {};
    if (formData.socialLinks) {
      for (const [k, v] of Object.entries(formData.socialLinks)) {
        if (v && v.trim()) {
          cleanedSocialLinks[k] = v.trim();
        }
      }
    }

    const payload: PortfolioFormData = {
      name: formData.name.trim(),
      title: formData.title.trim(),
      username: formData.username.trim().toLowerCase(),
      about: formData.about?.trim() || undefined,
      email: formData.email?.trim() || undefined,
      phone: formData.phone?.trim() || undefined,
      location: formData.location?.trim() || undefined,
      profileImageUrl: formData.profileImageUrl?.trim() || undefined,
      socialLinks: cleanedSocialLinks,
      template: formData.template || "modern",
      animationStyle: normalizeAnimationStyle(formData.animationStyle),
    };

    if (onSubmit) {
      onSubmit(payload);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="@container space-y-8">
      {/* Server Error Alert Banner */}
      {serverError && (
        <div role="alert" className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3">
          <AlertCircleIcon className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <h4 className="text-sm font-bold text-rose-900">
              {mode === "create" ? "Unable to create portfolio" : "Unable to save portfolio changes"}
            </h4>
            <p className="text-xs text-rose-700 mt-0.5 leading-relaxed break-words">{serverError}</p>
          </div>
        </div>
      )}

      {/* 1. Basic Information Card */}
      <section className="bg-white rounded-2xl border border-[#eae6f5] p-5 @2xl:p-8 shadow-xs">
        <div className="flex items-center gap-2.5 pb-4 mb-6 border-b border-[#f1edf9]">
          <div className="w-8 h-8 rounded-lg bg-[#f3f0ff] border border-[#dcd3f8] flex items-center justify-center text-[#6e56cf]">
            <UserIcon className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#0f172a]">
              Personal Information
            </h2>
            <p className="text-xs text-[#64748b]">
              Your primary professional identity showcased on your portfolio.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 @lg:grid-cols-2 gap-5">
          {/* Full Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="portfolio-name"
              className="block text-xs font-semibold text-[#0f172a] uppercase tracking-wider"
            >
              Full Name <span className="text-[#6e56cf]">*</span>
            </label>
            <input
              id="portfolio-name"
              type="text"
              required
              value={formData.name}
              onChange={(e) => handleChange("name", e.target.value)}
              onBlur={() => handleBlur("name")}
              placeholder="e.g. Siyumi Gamage"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "name-error" : undefined}
              className={`block w-full rounded-xl border text-base sm:text-sm text-[#0f172a] placeholder-[#94a3b8] bg-[#fbfaff] transition-all px-3.5 py-2.5 focus:bg-white focus:outline-none focus:ring-2 min-h-11 sm:min-h-10 pointer-coarse:min-h-11 ${
                errors.name
                  ? "border-[#f87171] focus:border-[#ef4444] focus:ring-[#ef4444]/20"
                  : "border-[#eae6f5] hover:border-[#dcd3f8] focus:border-[#6e56cf] focus:ring-[#6e56cf]/20"
              }`}
            />
            {errors.name && (
              <p id="name-error" className="flex items-start gap-1.5 text-xs text-[#dc2626] font-medium mt-1 break-words">
                <AlertCircleIcon className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{errors.name}</span>
              </p>
            )}
          </div>

          {/* Professional Title */}
          <div className="space-y-1.5">
            <label
              htmlFor="portfolio-title"
              className="block text-xs font-semibold text-[#0f172a] uppercase tracking-wider"
            >
              Professional Title <span className="text-[#6e56cf]">*</span>
            </label>
            <input
              id="portfolio-title"
              type="text"
              required
              value={formData.title}
              onChange={(e) => handleChange("title", e.target.value)}
              onBlur={() => handleBlur("title")}
              placeholder="e.g. Full Stack Developer"
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? "title-error" : undefined}
              className={`block w-full rounded-xl border text-base sm:text-sm text-[#0f172a] placeholder-[#94a3b8] bg-[#fbfaff] transition-all px-3.5 py-2.5 focus:bg-white focus:outline-none focus:ring-2 min-h-11 sm:min-h-10 pointer-coarse:min-h-11 ${
                errors.title
                  ? "border-[#f87171] focus:border-[#ef4444] focus:ring-[#ef4444]/20"
                  : "border-[#eae6f5] hover:border-[#dcd3f8] focus:border-[#6e56cf] focus:ring-[#6e56cf]/20"
              }`}
            />
            {errors.title && (
              <p id="title-error" className="flex items-start gap-1.5 text-xs text-[#dc2626] font-medium mt-1 break-words">
                <AlertCircleIcon className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{errors.title}</span>
              </p>
            )}
          </div>

          {/* About Me */}
          <div className="@lg:col-span-2 space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="portfolio-about"
                className="block text-xs font-semibold text-[#0f172a] uppercase tracking-wider"
              >
                About Me
              </label>
              <span className="text-xs sm:text-[11px] text-[#94a3b8]">Optional bio</span>
            </div>
            <textarea
              id="portfolio-about"
              rows={4}
              value={formData.about || ""}
              onChange={(e) => handleChange("about", e.target.value)}
              placeholder="Share a concise introduction about your background, expertise, and what drives your work..."
              className="block w-full rounded-xl border border-[#eae6f5] text-base sm:text-sm text-[#0f172a] placeholder-[#94a3b8] bg-[#fbfaff] transition-all px-3.5 py-2.5 hover:border-[#dcd3f8] focus:bg-white focus:outline-none focus:border-[#6e56cf] focus:ring-2 focus:ring-[#6e56cf]/20 resize-y"
            />
          </div>
        </div>
      </section>

      {/* 2. Contact Information Card */}
      <section className="bg-white rounded-2xl border border-[#eae6f5] p-5 @2xl:p-8 shadow-xs">
        <div className="flex items-center gap-2.5 pb-4 mb-6 border-b border-[#f1edf9]">
          <div className="w-8 h-8 rounded-lg bg-[#f3f0ff] border border-[#dcd3f8] flex items-center justify-center text-[#6e56cf]">
            <MailIcon className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#0f172a]">
              Contact Information
            </h2>
            <p className="text-xs text-[#64748b]">
              Public contact channels displayed on your portfolio for recruiters and clients.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 @lg:grid-cols-2 @3xl:grid-cols-3 gap-5">
          {/* Email */}
          <div className="space-y-1.5">
            <label
              htmlFor="portfolio-email"
              className="block text-xs font-semibold text-[#0f172a] uppercase tracking-wider"
            >
              Contact Email
            </label>
            <input
              id="portfolio-email"
              type="email"
              value={formData.email || ""}
              onChange={(e) => handleChange("email", e.target.value)}
              onBlur={() => handleBlur("email")}
              placeholder="you@domain.com"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "email-error" : undefined}
              className={`block w-full rounded-xl border text-base sm:text-sm text-[#0f172a] placeholder-[#94a3b8] bg-[#fbfaff] transition-all px-3.5 py-2.5 focus:bg-white focus:outline-none focus:ring-2 min-h-11 sm:min-h-10 pointer-coarse:min-h-11 ${
                errors.email
                  ? "border-[#f87171] focus:border-[#ef4444] focus:ring-[#ef4444]/20"
                  : "border-[#eae6f5] hover:border-[#dcd3f8] focus:border-[#6e56cf] focus:ring-[#6e56cf]/20"
              }`}
            />
            {errors.email && (
              <p id="email-error" className="flex items-start gap-1.5 text-xs text-[#dc2626] font-medium mt-1 break-words">
                <AlertCircleIcon className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{errors.email}</span>
              </p>
            )}
          </div>

          {/* Phone */}
          <div className="space-y-1.5">
            <label
              htmlFor="portfolio-phone"
              className="block text-xs font-semibold text-[#0f172a] uppercase tracking-wider"
            >
              Phone Number
            </label>
            <input
              id="portfolio-phone"
              type="tel"
              value={formData.phone || ""}
              onChange={(e) => handleChange("phone", e.target.value)}
              placeholder="+1 (555) 012-3456"
              className="block w-full rounded-xl border border-[#eae6f5] text-base sm:text-sm text-[#0f172a] placeholder-[#94a3b8] bg-[#fbfaff] transition-all px-3.5 py-2.5 hover:border-[#dcd3f8] focus:bg-white focus:outline-none focus:border-[#6e56cf] focus:ring-2 focus:ring-[#6e56cf]/20 min-h-11 sm:min-h-10 pointer-coarse:min-h-11"
            />
          </div>

          {/* Location */}
          <div className="space-y-1.5">
            <label
              htmlFor="portfolio-location"
              className="block text-xs font-semibold text-[#0f172a] uppercase tracking-wider"
            >
              Location
            </label>
            <input
              id="portfolio-location"
              type="text"
              value={formData.location || ""}
              onChange={(e) => handleChange("location", e.target.value)}
              placeholder="e.g. San Francisco, CA"
              className="block w-full rounded-xl border border-[#eae6f5] text-base sm:text-sm text-[#0f172a] placeholder-[#94a3b8] bg-[#fbfaff] transition-all px-3.5 py-2.5 hover:border-[#dcd3f8] focus:bg-white focus:outline-none focus:border-[#6e56cf] focus:ring-2 focus:ring-[#6e56cf]/20 min-h-11 sm:min-h-10 pointer-coarse:min-h-11"
            />
          </div>
        </div>
      </section>

      {/* 3. Profile Image Card */}
      <section className="bg-white rounded-2xl border border-[#eae6f5] p-5 @2xl:p-8 shadow-xs">
        <div className="flex items-center gap-2.5 pb-4 mb-6 border-b border-[#f1edf9]">
          <div className="w-8 h-8 rounded-lg bg-[#f3f0ff] border border-[#dcd3f8] flex items-center justify-center text-[#6e56cf]">
            <ImageIcon className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#0f172a]">
              Profile Image
            </h2>
            <p className="text-xs text-[#64748b]">
              Provide an avatar URL to personalize your portfolio header.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
          {/* Avatar Preview */}
          <div className="flex flex-col items-center gap-2">
            <div className="w-20 h-20 rounded-2xl bg-[#f3f0ff] border-2 border-[#dcd3f8] flex items-center justify-center overflow-hidden shadow-xs relative">
              {formData.profileImageUrl && !imageLoadError ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={formData.profileImageUrl}
                  alt={formData.name || "Portfolio avatar preview"}
                  className="w-full h-full object-cover"
                  onError={() => setImageLoadError(true)}
                />
              ) : (
                <div className="text-lg font-bold text-[#6e56cf]">
                  {formData.name
                    ? formData.name
                        .split(" ")
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase()
                    : "FC"}
                </div>
              )}
            </div>
            <span className="text-xs sm:text-[10px] uppercase font-mono tracking-wider text-[#94a3b8]">
              {formData.profileImageUrl && !imageLoadError ? "Live Preview" : "Avatar Fallback"}
            </span>
          </div>

          {/* URL Input */}
          <div className="flex-1 w-full space-y-1.5">
            <label
              htmlFor="portfolio-image-url"
              className="block text-xs font-semibold text-[#0f172a] uppercase tracking-wider"
            >
              Profile Image URL
            </label>
            <input
              id="portfolio-image-url"
              type="url"
              value={formData.profileImageUrl || ""}
              onChange={(e) => handleChange("profileImageUrl", e.target.value)}
              placeholder="https://images.unsplash.com/... or https://github.com/username.png"
              className="block w-full rounded-xl border border-[#eae6f5] text-base sm:text-sm text-[#0f172a] placeholder-[#94a3b8] bg-[#fbfaff] transition-all px-3.5 py-2.5 hover:border-[#dcd3f8] focus:bg-white focus:outline-none focus:border-[#6e56cf] focus:ring-2 focus:ring-[#6e56cf]/20 min-h-11 sm:min-h-10 pointer-coarse:min-h-11"
            />
            <p className="text-xs sm:text-[11px] text-[#64748b]">
              Paste a public image URL from GitHub, LinkedIn, Unsplash, or your CDN.
            </p>
          </div>
        </div>
      </section>

      {/* 4. Social Links Card */}
      <section className="bg-white rounded-2xl border border-[#eae6f5] p-5 @2xl:p-8 shadow-xs">
        <div className="flex items-center gap-2.5 pb-4 mb-6 border-b border-[#f1edf9]">
          <div className="w-8 h-8 rounded-lg bg-[#f3f0ff] border border-[#dcd3f8] flex items-center justify-center text-[#6e56cf]">
            <GlobeIcon className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#0f172a]">
              Social &amp; Professional Links
            </h2>
            <p className="text-xs text-[#64748b]">
              Direct visitors to your active repositories, profiles, and external work.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 @lg:grid-cols-2 gap-5">
          {/* GitHub */}
          <div className="space-y-1.5">
            <label
              htmlFor="social-github"
              className="block text-xs font-semibold text-[#0f172a] uppercase tracking-wider"
            >
              GitHub URL
            </label>
            <input
              id="social-github"
              type="url"
              value={formData.socialLinks?.github || ""}
              onChange={(e) => handleSocialChange("github", e.target.value)}
              placeholder="https://github.com/username"
              className="block w-full rounded-xl border border-[#eae6f5] text-base sm:text-sm text-[#0f172a] placeholder-[#94a3b8] bg-[#fbfaff] transition-all px-3.5 py-2.5 hover:border-[#dcd3f8] focus:bg-white focus:outline-none focus:border-[#6e56cf] focus:ring-2 focus:ring-[#6e56cf]/20 min-h-11 sm:min-h-10 pointer-coarse:min-h-11"
            />
          </div>

          {/* LinkedIn */}
          <div className="space-y-1.5">
            <label
              htmlFor="social-linkedin"
              className="block text-xs font-semibold text-[#0f172a] uppercase tracking-wider"
            >
              LinkedIn URL
            </label>
            <input
              id="social-linkedin"
              type="url"
              value={formData.socialLinks?.linkedin || ""}
              onChange={(e) => handleSocialChange("linkedin", e.target.value)}
              placeholder="https://linkedin.com/in/username"
              className="block w-full rounded-xl border border-[#eae6f5] text-base sm:text-sm text-[#0f172a] placeholder-[#94a3b8] bg-[#fbfaff] transition-all px-3.5 py-2.5 hover:border-[#dcd3f8] focus:bg-white focus:outline-none focus:border-[#6e56cf] focus:ring-2 focus:ring-[#6e56cf]/20 min-h-11 sm:min-h-10 pointer-coarse:min-h-11"
            />
          </div>

          {/* Twitter / X */}
          <div className="space-y-1.5">
            <label
              htmlFor="social-twitter"
              className="block text-xs font-semibold text-[#0f172a] uppercase tracking-wider"
            >
              Twitter / X URL
            </label>
            <input
              id="social-twitter"
              type="url"
              value={formData.socialLinks?.twitter || ""}
              onChange={(e) => handleSocialChange("twitter", e.target.value)}
              placeholder="https://x.com/username"
              className="block w-full rounded-xl border border-[#eae6f5] text-base sm:text-sm text-[#0f172a] placeholder-[#94a3b8] bg-[#fbfaff] transition-all px-3.5 py-2.5 hover:border-[#dcd3f8] focus:bg-white focus:outline-none focus:border-[#6e56cf] focus:ring-2 focus:ring-[#6e56cf]/20 min-h-11 sm:min-h-10 pointer-coarse:min-h-11"
            />
          </div>

          {/* Personal Website */}
          <div className="space-y-1.5">
            <label
              htmlFor="social-website"
              className="block text-xs font-semibold text-[#0f172a] uppercase tracking-wider"
            >
              Personal Website / Blog
            </label>
            <input
              id="social-website"
              type="url"
              value={formData.socialLinks?.website || ""}
              onChange={(e) => handleSocialChange("website", e.target.value)}
              placeholder="https://yourdomain.com"
              className="block w-full rounded-xl border border-[#eae6f5] text-base sm:text-sm text-[#0f172a] placeholder-[#94a3b8] bg-[#fbfaff] transition-all px-3.5 py-2.5 hover:border-[#dcd3f8] focus:bg-white focus:outline-none focus:border-[#6e56cf] focus:ring-2 focus:ring-[#6e56cf]/20 min-h-11 sm:min-h-10 pointer-coarse:min-h-11"
            />
          </div>
        </div>
      </section>

      {/* 5. Handle & Template Settings Card */}
      <section className="bg-white rounded-2xl border border-[#eae6f5] p-5 @2xl:p-8 shadow-xs">
        <div className="flex items-center gap-2.5 pb-4 mb-6 border-b border-[#f1edf9]">
          <div className="w-8 h-8 rounded-lg bg-[#f3f0ff] border border-[#dcd3f8] flex items-center justify-center text-[#6e56cf]">
            <SparklesIcon className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#0f172a]">
              Portfolio Handle &amp; Template
            </h2>
            <p className="text-xs text-[#64748b]">
              Your public URL address and initial visual theme.
            </p>
          </div>
        </div>

        {/* Username */}
        {(() => {
          const usernameErrMsg = errors.username || serverFieldErrors?.username;
          return (
            <div className="space-y-2 mb-8">
              <label
                htmlFor="portfolio-username"
                className="block text-xs font-semibold text-[#0f172a] uppercase tracking-wider"
              >
                Portfolio Username (Handle) <span className="text-[#6e56cf]">*</span>
              </label>
              <div
                className={`flex items-center rounded-xl border bg-[#fbfaff] focus-within:bg-white overflow-hidden transition-all ${
                  usernameErrMsg
                    ? "border-[#f87171] focus-within:border-[#ef4444] focus-within:ring-2 focus-within:ring-[#ef4444]/20"
                    : "border-[#eae6f5] focus-within:border-[#6e56cf] focus-within:ring-2 focus-within:ring-[#6e56cf]/20"
                }`}
              >
                <span className="shrink-0 self-stretch flex items-center px-3 @md:px-3.5 text-xs font-mono text-[#64748b] bg-[#f4f2fa] border-r border-[#eae6f5] select-none">
                  <span className="hidden @md:inline">foliocraft.dev</span>/u/
                </span>
                <input
                  id="portfolio-username"
                  type="text"
                  required
                  disabled={isSubmitting}
                  value={formData.username}
                  onChange={(e) => handleChange("username", e.target.value.toLowerCase())}
                  onBlur={() => handleBlur("username")}
                  placeholder="yourusername"
                  aria-invalid={Boolean(usernameErrMsg)}
                  aria-describedby={usernameErrMsg ? "username-error" : "username-hint"}
                  className="flex-1 min-w-0 px-3.5 py-2.5 text-base sm:text-sm text-[#0f172a] placeholder-[#94a3b8] bg-transparent focus:outline-none disabled:opacity-50 min-h-11 sm:min-h-10 pointer-coarse:min-h-11"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                <span id="username-hint" className="min-w-0 break-all text-[#64748b]">
                  Your public URL:{" "}
                  <strong className="text-[#6e56cf] font-mono">
                    /u/{formData.username || "yourname"}
                  </strong>
                </span>
                <span className="text-xs sm:text-[11px] text-[#64748b]">1-50 chars (a-z, 0-9, -, _)</span>
              </div>

              {/* Real-time Availability Feedback */}
              {availabilityStatus === "checking" && (
                <div className="flex items-center gap-1.5 text-xs text-[#6e56cf] mt-1 font-medium" data-testid="username-checking">
                  <Loader2Icon className="w-3.5 h-3.5" />
                  <span>Checking username availability...</span>
                </div>
              )}
              {availabilityStatus === "available" && !usernameErrMsg && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-600 mt-1 font-medium" data-testid="username-available">
                  <CheckCircleIcon className="w-3.5 h-3.5" />
                  <span>{availabilityMessage || "Username is available"}</span>
                </div>
              )}
              {availabilityStatus === "unavailable" && !usernameErrMsg && (
                <div className="flex items-start gap-1.5 text-xs text-rose-600 mt-1 font-medium break-words" data-testid="username-unavailable">
                  <AlertCircleIcon className="w-3.5 h-3.5" />
                  <span>{availabilityMessage || "Username is already taken or reserved"}</span>
                </div>
              )}

              {usernameErrMsg && (
                <p id="username-error" className="flex items-start gap-1.5 text-xs text-[#dc2626] font-medium mt-1 break-words">
                  <AlertCircleIcon className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{usernameErrMsg}</span>
                </p>
              )}
            </div>
          );
        })()}

        {/* Template Selection */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label
              id="template-selector-label"
              className="block text-xs font-semibold text-[#0f172a] uppercase tracking-wider"
            >
              Curated Presentation Theme
            </label>
            {portfolioId && (
              <Link
                href={`/portfolio/templates?id=${encodeURIComponent(portfolioId)}`}
                className="text-xs font-semibold text-[#6e56cf] hover:text-[#5d46be] inline-flex items-center gap-1 min-h-6 pointer-coarse:min-h-11 rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf]"
              >
                <span>Browse Gallery &amp; Previews</span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            )}
          </div>
          <TemplateSelector
            value={(formData.template as PortfolioTemplateId) || "modern"}
            onChange={(selectedTemplate) => handleChange("template", selectedTemplate)}
            disabled={isSubmitting}
            aria-labelledby="template-selector-label"
          />
        </div>
      </section>

      {/* 6. Animation Settings Card (Phase 14) */}
      <section
        data-testid="animation-settings-section"
        aria-labelledby="animation-settings-heading"
        className="bg-white rounded-2xl border border-[#eae6f5] p-5 @2xl:p-8 shadow-xs"
      >
        <div className="flex items-center gap-2.5 pb-4 mb-6 border-b border-[#f1edf9]">
          <div className="w-8 h-8 rounded-lg bg-[#f3f0ff] border border-[#dcd3f8] flex items-center justify-center text-[#6e56cf]">
            <SparklesIcon className="w-4 h-4" />
          </div>
          <div>
            <h2 id="animation-settings-heading" className="text-base font-bold text-[#0f172a]">
              Animation Settings
            </h2>
            <p className="text-xs text-[#64748b]">
              How your published portfolio moves. Preview it live, then save.
            </p>
          </div>
        </div>
        <AnimationStyleSelector
          value={formData.animationStyle}
          templateId={formData.template}
          onChange={(style) => handleChange("animationStyle", style)}
          disabled={isSubmitting}
          aria-labelledby="animation-settings-heading"
        />
      </section>

      {/* Form Submission Buttons */}
      <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 pt-4 border-t border-[#eae6f5]">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold text-[#475569] bg-white hover:bg-[#f8f7fd] border border-[#eae6f5] transition-colors cursor-pointer min-h-11 sm:min-h-10 pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] focus-visible:ring-offset-2"
          >
            Cancel
          </button>
        ) : (
          <Link
            href="/dashboard"
            className="w-full sm:w-auto inline-flex items-center justify-center px-5 py-2.5 rounded-xl text-sm font-semibold text-center text-[#475569] bg-white hover:bg-[#f8f7fd] border border-[#eae6f5] transition-colors min-h-11 sm:min-h-10 pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] focus-visible:ring-offset-2"
          >
            Back to Dashboard
          </Link>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#6e56cf] hover:bg-[#5d46be] shadow-md shadow-[#6e56cf]/25 hover:shadow-lg hover:shadow-[#6e56cf]/35 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 min-h-11 sm:min-h-10 pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6e56cf] focus-visible:ring-offset-2"
        >
          {isSubmitting ? (
            <span>{mode === "create" ? "Creating Portfolio..." : "Saving Changes..."}</span>
          ) : mode === "create" ? (
            <span>Create Portfolio</span>
          ) : (
            <span>Save Changes</span>
          )}
        </button>
      </div>
    </form>
  );
}
