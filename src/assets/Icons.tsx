export const BrandIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    xmlSpace="preserve"
    width={261}
    height={386}
    viewBox="64 36 261 386"
    {...props}
  >
    <path
      fill="currentColor"
      d="M242.896 67.068c13.003 11.026 20.749 24.527 24.755 40.874 7.135 29.11-9.976 59.556-34.578 69.507-8.917 3.606-18.16 5.27-27.662 5.963-3.432.25-4.367-1.371-2.986-4.228 3.712-7.681 6.984-14.763 16.054-19.092 15.907-7.592 23.269-21.747 22.335-39.653-.876-16.782-9.248-28.989-23.827-36.724-23.613-12.528-53.232-3.092-64.734 19.898-11.51 23.006-.034 48.478 19.724 57.6 8.876 4.098 10.586 12.192 14.263 19.369 1.218 2.377-.842 3.358-2.917 3.237-25.064-1.46-50.024-12.824-60.37-42.071-12.2-34.484 9.233-72.518 40.966-85.766 28.338-11.831 54.541-7.783 78.977 11.086M197.77 405.877c-.002-69.769-.01-139.056.004-208.344.002-7.902-1.087-8.42 8.169-9.023 19.395-1.262 38.744-3.144 58.084-5.232 15.688-1.694 31.346-3.763 47.077-5.09 4.615-.39 5.525.764 3.6 5.095-5.34 12.007-10.963 23.89-16.125 35.972-1.883 4.408-5.238 4.32-8.654 3.769-13.487-2.175-27.147-2.527-40.69-4.117-8.573-1.007-17.182-1.842-25.862-1.855-3.971-.006-5.214 1.317-5.215 5.177-.004 18.818.914 37.579 3.188 56.256 2.675 21.97 6.919 43.576 15.652 64.076.26.611.3 1.367.688 1.864 5.923 7.585 3.263 13.69-2.085 20.643-11.057 14.373-21.18 29.464-31.754 44.21-1.263 1.763-2.045 4.312-5.054 4.284-1.812-2.237-.699-4.832-1.023-7.685M174.946 187.815c18.26 1.599 15.153-1.047 15.194 15.702.17 67.991.093 135.983.072 203.975 0 2.045.672 4.31-1.01 6.11-2.801-.288-3.537-2.598-4.72-4.263-12.156-17.107-24.206-34.29-36.407-51.364-1.594-2.23-1.59-4.006-.514-6.398 11.99-26.664 18.295-54.699 20.339-83.808 1.049-14.937 2.014-29.86 2.15-44.84.041-4.578-1.441-6.102-6.082-5.9-14.149.615-28.172 2.54-42.27 3.643-8.12.635-16.295.764-24.325 2.442-3.187.666-5.217-.84-6.61-3.907-5.435-11.973-11.077-23.851-16.648-35.762-.696-1.49-1.909-3.03-.606-4.621 1.235-1.508 3.054-.833 4.694-.694 25.183 2.138 50.163 6.177 75.404 7.864 6.943.464 13.846 1.83 21.34 1.821"
    />
  </svg>
);

export function BoardIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect
        x="2.5"
        y="3"
        width="15"
        height="14"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M7.5 3v14M12.5 3v14" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
export function ChevronIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="m6 3.5 4.5 4.5L6 12.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
export function ChevronDownIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="m3.5 6 4.5 4.5L12.5 6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
export function PlusIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M10 4v12M4 10h12"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function CalendarIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect
        x="2.3"
        y="3.5"
        width="11.4"
        height="10"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <path
        d="M5 2.5v2M11 2.5v2M2.5 6.5h11"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function MoreIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <circle cx="4" cy="10" r="1.3" />
      <circle cx="10" cy="10" r="1.3" />
      <circle cx="16" cy="10" r="1.3" />
    </svg>
  );
}
export function CloseIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="m5 5 10 10M15 5 5 15"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function MinimizeIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M4 14h12"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function RestoreIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M7 5h8a1 1 0 0 1 1 1v8"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <rect
        x="4"
        y="7"
        width="10"
        height="9"
        rx="1"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}
export function MaximizeIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect
        x="4.5"
        y="4.5"
        width="11"
        height="11"
        rx="1"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}
