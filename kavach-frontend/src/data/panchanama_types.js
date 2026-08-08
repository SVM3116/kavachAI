// panchanama_types.js
// 9 Panchanama type configurations with Kannada labels, field matrix, and metadata.
// Colors are expressed as CSS variable names (strings) for use in inline styles.
// Icons use Lucide icon names (imported and rendered in TypeSelector/PanchanamaCardView).

export const PANCHANAMA_TYPES = {
  SPOT:            { id: "SPOT",            label: "Spot Panchanama",             kannada: "ಸ್ಥಳ ಪಂಚನಾಮೆ",               description: "Scene inspection and boundary documentation",         icon: "MapPin",       colorVar: "--color-info",    complaint_required: false },
  CRIME_SCENE:     { id: "CRIME_SCENE",     label: "Crime Scene Panchanama",      kannada: "ಅಪರಾಧ ಸ್ಥಳದ ಪಂಚನಾಮೆ",         description: "Crime scene examination and evidence recovery",      icon: "Search",       colorVar: "--color-error",   complaint_required: false, advisory: true },
  RAID:            { id: "RAID",            label: "Raid Panchanama",             kannada: "ದಾಳಿ ಪಂಚನಾಮೆ",               description: "Search and raid operation documentation",            icon: "Shield",       colorVar: "--color-saffron", complaint_required: false, advisory: true },
  SEIZURE:         { id: "SEIZURE",         label: "Seizure Panchanama",          kannada: "ಜಪ್ತಿ ಪಂಚನಾಮೆ",              description: "Seizure and confiscation of items or property",      icon: "Lock",         colorVar: "--color-navy",    complaint_required: false, advisory: true },
  INQUEST:         { id: "INQUEST",         label: "Inquest Panchanama",          kannada: "ಶವ ತಪಾಸಣೆ ಪಂಚನಾಮೆ",          description: "Body examination and inquest proceedings",           icon: "Gavel",        colorVar: "--color-text-secondary", complaint_required: false, advisory: true },
  VEHICLE:         { id: "VEHICLE",         label: "Vehicle Panchanama",          kannada: "ವಾಹನ ಪಂಚನಾಮೆ",               description: "Vehicle examination and documentation",              icon: "Car",          colorVar: "--color-info",    complaint_required: false },
  MOBILE_ANALYSIS: { id: "MOBILE_ANALYSIS", label: "Mobile Analysis Panchanama", kannada: "ಮೊಬೈಲ್ ಅನಾಲಿಸಿಸ್ ಪಂಚನಾಮೆ",    description: "Mobile device examination and data extraction",       icon: "Smartphone",   colorVar: "--color-info",    complaint_required: false },
  RELEASE:         { id: "RELEASE",         label: "Release Panchanama",          kannada: "ಬಿಡುಗಡೆ ಪಂಚನಾಮೆ",             description: "Release of seized property or custody",              icon: "Unlock",       colorVar: "--color-success", complaint_required: true  },
  SEIZURE_RELEASE: { id: "SEIZURE_RELEASE", label: "Seizure Release Panchanama", kannada: "ಜಪ್ತಿ ಬಿಡುಗಡೆ ಪಂಚನಾಮೆ",       description: "Release of seized items from prior seizure case",    icon: "PackageOpen",  colorVar: "--color-success", complaint_required: true  },
};

export const PANCHANAMA_TYPE_LIST = Object.values(PANCHANAMA_TYPES);

export const FIELD_MATRIX = {
  complaint_link:    { SPOT: "optional", CRIME_SCENE: "optional", RAID: "optional", SEIZURE: "optional", INQUEST: "optional", VEHICLE: "optional", MOBILE_ANALYSIS: "optional", RELEASE: "required", SEIZURE_RELEASE: "required" },
  scene_boundaries:  { SPOT: "required", CRIME_SCENE: "required", RAID: "required", SEIZURE: "required", INQUEST: "required", VEHICLE: "optional", MOBILE_ANALYSIS: "none",     RELEASE: "optional", SEIZURE_RELEASE: "optional" },
  seized_items:      { SPOT: "optional", CRIME_SCENE: "optional", RAID: "required", SEIZURE: "required", INQUEST: "none",     VEHICLE: "optional", MOBILE_ANALYSIS: "optional", RELEASE: "required", SEIZURE_RELEASE: "required" },
  body_description:  { SPOT: "none",     CRIME_SCENE: "none",     RAID: "none",     SEIZURE: "none",     INQUEST: "required", VEHICLE: "none",     MOBILE_ANALYSIS: "none",     RELEASE: "none",     SEIZURE_RELEASE: "none"     },
  vehicle_details:   { SPOT: "none",     CRIME_SCENE: "none",     RAID: "none",     SEIZURE: "none",     INQUEST: "none",     VEHICLE: "required", MOBILE_ANALYSIS: "none",     RELEASE: "optional", SEIZURE_RELEASE: "optional" },
  device_details:    { SPOT: "none",     CRIME_SCENE: "none",     RAID: "none",     SEIZURE: "none",     INQUEST: "none",     VEHICLE: "none",     MOBILE_ANALYSIS: "required", RELEASE: "none",     SEIZURE_RELEASE: "none"     },
  release_details:   { SPOT: "none",     CRIME_SCENE: "none",     RAID: "none",     SEIZURE: "none",     INQUEST: "none",     VEHICLE: "none",     MOBILE_ANALYSIS: "none",     RELEASE: "required", SEIZURE_RELEASE: "required" },
  gps_coordinates:   { SPOT: "optional", CRIME_SCENE: "optional", RAID: "optional", SEIZURE: "optional", INQUEST: "optional", VEHICLE: "optional", MOBILE_ANALYSIS: "optional", RELEASE: "optional", SEIZURE_RELEASE: "optional" },
  photo_evidence:    { SPOT: "required", CRIME_SCENE: "required", RAID: "required", SEIZURE: "required", INQUEST: "required", VEHICLE: "required", MOBILE_ANALYSIS: "required", RELEASE: "optional", SEIZURE_RELEASE: "optional" },
  video_evidence:    { SPOT: "required", CRIME_SCENE: "required", RAID: "required", SEIZURE: "optional", INQUEST: "required", VEHICLE: "required", MOBILE_ANALYSIS: "required", RELEASE: "none",     SEIZURE_RELEASE: "none"     },
};

export const PANCHANAMA_STATUSES = {
  Draft:     { label: "Draft",        colorVar: "--color-text-secondary", bgVar: "--color-off-white" },
  Review:    { label: "Under Review", colorVar: "--color-warning",        bgVar: "--color-saffron-pale" },
  Approved:  { label: "Approved",     colorVar: "--color-info",           bgVar: "--color-off-white" },
  Finalized: { label: "Finalized",    colorVar: "--color-success",        bgVar: "--color-off-white" },
};

export const ADVISORY_TYPES = ["CRIME_SCENE", "RAID", "SEIZURE", "INQUEST"];

export default PANCHANAMA_TYPES;
