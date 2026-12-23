import { PAGE_PATHS } from "../constants/pages";
import { useLocation } from "react-router-dom";

export function usePage() {
  const { pathname } = useLocation();
  return (Object.keys(PAGE_PATHS) as Array<keyof typeof PAGE_PATHS>)
      .find((key) => PAGE_PATHS[key] === pathname.replace(/\/$/, '')) ?? 'board';
}