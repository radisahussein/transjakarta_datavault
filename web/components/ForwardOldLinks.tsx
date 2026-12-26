"use client";
import { useEffect } from "react";

// Before this page existed the dashboard lived at the root, so old links like /#peaks or /?corridor=1 still land here.
const DASHBOARD_HASHES = ["#ridership", "#fares", "#stops", "#peaks"];

export function ForwardOldLinks() {
  useEffect(() => {
    const { search, hash } = window.location;
    if (search || DASHBOARD_HASHES.includes(hash)) window.location.replace(`/dashboard${search}${hash}`);
  }, []);
  return null;
}
