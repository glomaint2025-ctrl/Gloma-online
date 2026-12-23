"use client";
import { createContext } from "react";
import type { Dict, Lang } from "./lang";

export const DictContext = createContext<Dict | null>(null);
export const LangContext = createContext<Lang>("en");
