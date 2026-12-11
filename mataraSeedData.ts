import type {
  AcquisitionStageCode,
  LandAcquisitionDataset,
  LandCompensation,
  LandInterest,
  LandParcel,
  LandPayment,
  LandPerson,
  LandProject,
  ParcelGisMeta,
  ProjectStatus,
  StatusWorkflowAlert,
} from '../types/landAcquisition';

const GN_DIVISIONS = [
  'Walgama',
  'Madiha East',
  'Nupe',
  'Polhena',
  'Fort',
  'Kotuwegoda',
  'Welegoda',
  'Hiththetiya West',
  'Kamburugamuwa',
  'Pamburana',
  'Uyanwatta',
  'Weraduwa',
  'Navimana North',
  'Thudawa',
  'Matara Town',
  'Dondra West',
];

const INSTITUTIONS: Array<{ name: string; type: string; prefix: string }> = [
  { name: 'Road Development Authority (RDA)', type: 'B2 - Road Widening', prefix: 'RDA/MTR' },
  { name: 'Ministry of Education', type: 'B1 - School Expansion', prefix: 'MOE/SP' },
  { name: 'Ministry of Health', type: 'B1 - Hospital Infrastructure', prefix: 'MOH/MTR' },
  { name: 'Department of Irrigation', type: 'B1 - Flood Mitigation', prefix: 'IRR/NIL' },
  { name: 'Matara Municipal Council', type: 'B3 - Public Facility', prefix: 'MMC/LA' },
  { name: 'Urban Development Authority (UDA)', type: 'B2 - Urban Renewal', prefix: 'UDA/MTR' },
  { name: 'National Water Supply & Drainage Board', type: 'B2 - Water Supply', prefix: 'NWSDB/MTR' },
];

const PROJECT_TEMPLATES = [
  'Matara–Akuressa Road Widening (Walgama Section)',
  'Madiha Coastal Protection & Access Road',
  'Rahula–Sujatha School Playground Annex Acquisition',
  'Matara District General Hospital New OPD Wing',
  'Nilwala Ganga Right Bank Flood Bund Extension',
  'Nupe Junction Bus Bay & Traffic Decongestion',
  'Polhena Marine Tourism Access Corridor',
  'Kotuwegoda Drainage Canal Rehabilitation',
  'Hiththetiya West Vocational Training Center',
  'Kamburugamuwa Water Treatment Reservoir Site',
  'Pamburana Primary Health Care Clinic',
  'Uyanwatta Stadium Access & Parking Lot',
  'Weraduwa Agricultural Storage & Market Hub',
  'Navimana North Rural Bridge Approach Road',
  'Thudawa Paddy Field Irrigation Sluice Gate',
  'Matara Fort Heritage Walkway Buffer',
  'Dondra West Fisheries Harbour Approach',
  'Walgama Central Polytechnic Annex',
  'Madiha–Polhena Coastal Ring Road Phase II',
  'Nupe Railway Crossing Overhead Bridge Approach',
  'Welegoda Community Maternity Clinic',
  'Hiththetiya East Solid Waste Transfer Station',
  'Kamburugamuwa Expressway Feeder Link',
  'Pamburana Technical College Workshop Land',
  'Uyanwatta Electricity Grid Substation Site',
  'Weraduwa Flood Retention Basin Acquisition',
  'Navimana South Preschool & Daycare Complex',
  'Thudawa Canal Bank Stabilization Corridor',
  'Matara Town Multimodal Transport Hub',
  'Dondra Lighthouse Tourism Park Extension',
  'Walgama North Drinking Water Pumping Station',
  'Madiha Surfing Zone Public Amenities Plot',
  'Nupe Cultural & Public Library Annex',
  'Polhena Sewage Treatment Plant Buffer Zone',
  'Kotuwegoda Coastal Erosion Barrier Alignment',
  'Welegoda Primary School Classroom Block Land',
  'Hiththetiya West Sports Ground Expansion',
  'Kamburugamuwa University Hostel Access Road',
  'Pamburana Junction Roundabout Improvement',
  'Uyanwatta District Secretariat Record Archive',
  'Weraduwa Paddy Marketing Board Depot',
  'Navimana North Community Water Tank Site',
  'Thudawa Rural Road Widening Stage III',
  'Matara–Beliatta Rail Corridor Compensation Lot',
];

const STAGE_SEQUENCE: AcquisitionStageCode[] = [
  '01_APPLICATION',
  '02_MINISTRY_APPROVAL',
  '03_SECTION_2',
  '04_ADVANCE_TRACING',
  '05_SECTION_4',
  '06_OBJECTION_INQUIRY',
  '07_SECTION_5',
  '08_SECTION_6_SURVEY',
  '09_SECTION_7',
  '10_SECTION_8',
  '11_SECTION_9',
  '12_SECTION_10',
  '13_VALUATION',
  '14_SECTION_17_AWARD',
  '15_COMPENSATION',
  '16_SECTION_38',
  '16A_SECTION_38A_PROVISO',
  '17_HANDOVER',
];

const OWNERS_POOL = [
  { name: 'K.G. Bandusena Silva', nic: '196814203112', phone: '071-4421980', addr: 'No. 42, Beach Road, Madiha, Matara' },
  { name: 'H.P. Kusumalatha Jayawardena', nic: '197468901245', phone: '077-8193402', addr: '18/A, Akuressa Road, Walgama, Matara' },
  { name: 'M.A. Rohana Wickramasinghe', nic: '198120504481', phone: '076-3319084', addr: '112, Rahula Road, Nupe, Matara' },
  { name: 'S.D. Chandrani Edirisinghe', nic: '196573100892', phone: '071-9083321', addr: '27, Polhena Junction, Matara' },
  { name: 'W.K. Samantha Senanayake', nic: '197931102944', phone: '077-2301948', addr: '88/2, Anagarika Dharmapala Mw, Matara' },
  { name: 'D.L. Priyantha Abeywickrama', nic: '198509401763', phone: '071-6120944', addr: '09, Welegoda Lane, Matara' },
  { name: 'R.M. Indrani Gunasekara', nic: '197154302210', phone: '077-5541290', addr: '64, Hiththetiya West, Matara' },
  { name: 'N.T. Chaminda Liyanage', nic: '198817603305', phone: '075-8821034', addr: '140, Galle Road, Kamburugamuwa, Matara' },
];

// Deterministic Matara coordinates clustered realistically along the coast & Nilwala valley
function buildParcelPolygon(index: number): { centroid: { lat: number; lng: number }; polygon: { lat: number; lng: number }[] } {
  const baseLat = 5.9445 + ((index % 7) - 3) * 0.0042 + Math.floor(index / 14) * 0.0031;
  const baseLng = 80.522 + ((index % 9) - 4) * 0.0058 + Math.floor(index / 18) * 0.0024;
  const dLat = 0.00045 + (index % 3) * 0.00014;
  const dLng = 0.00055 + (index % 4) * 0.00015;
  const skew = ((index % 5) - 2) * 0.00008;

  const polygon = [
    { lat: Number((baseLat - dLat).toFixed(6)), lng: Number((baseLng - dLng).toFixed(6)) },
    { lat: Number((baseLat - dLat + skew).toFixed(6)), lng: Number((baseLng + dLng).toFixed(6)) },
    { lat: Number((baseLat + dLat).toFixed(6)), lng: Number((baseLng + dLng - skew).toFixed(6)) },
    { lat: Number((baseLat + dLat - skew).toFixed(6)), lng: Number((baseLng - dLng).toFixed(6)) },
  ];
  return {
    centroid: { lat: Number(baseLat.toFixed(6)), lng: Number(baseLng.toFixed(6)) },
    polygon,
  };
}

export function createMataraSeedDataset(): LandAcquisitionDataset {
  const Land_projects: LandProject[] = [];
  const land_parcel: LandParcel[] = [];
  const Land_person: LandPerson[] = [];
  const land_compensation: LandCompensation[] = [];
  const land_interest: LandInterest[] = [];
  const land_payments: LandPayment[] = [];
  const status_workflow_alerts: StatusWorkflowAlert[] = [];
  const parcel_gis_media: Record<string, ParcelGisMeta> = {};

  for (let i = 0; i < 44; i++) {
    const num = i + 1;
    const code = `MTR-LA-${String(num).padStart(3, '0')}`;
    const inst = INSTITUTIONS[i % INSTITUTIONS.length];
    const gn = GN_DIVISIONS[i % GN_DIVISIONS.length];
    const isDataEntered = i < 30; // Exact 30 of 44 entered as stated in the user brief

    const statusOptions: ProjectStatus[] = ['In Progress', 'In Progress', 'Completed', 'Pending', 'On Hold'];
    const projStatus: ProjectStatus =
      i % 7 === 0 ? 'Completed' : i % 11 === 0 ? 'On Hold' : isDataEntered ? statusOptions[i % 3] : 'Pending';

    const startMonth = String(((i % 9) + 1)).padStart(2, '0');
    const startYear = i < 20 ? '2024' : i < 36 ? '2025' : '2026';
    const startDate = `${startYear}-${startMonth}-${String(((i * 3) % 24) + 1).padStart(2, '0')}`;

    const project: LandProject = {
      id: `PRJ-${String(num).padStart(3, '0')}`,
      project_name: PROJECT_TEMPLATES[i],
      project_type: inst.type,
      location: `${gn}, Matara`,
      start_date: startDate,
      status: projStatus,
      created_at: `${startDate}T09:00:00Z`,
      project_description: `Acquisition of private allotments for ${PROJECT_TEMPLATES[i]} under Land Acquisition Act No. 9 of 1950.`,
      divisional_secretariat: 'Matara',
      gn_division: gn,
      gazette_number: isDataEntered ? `23${40 + i}/${10 + (i % 18)}` : 'Pending Gazette',
      remarks: isDataEntered
        ? 'Existing project records entered and verified for Oct 31 milestone.'
        : 'Awaiting remaining field lot & valuation sheet entry before Oct 31.',
      requesting_institution: inst.name,
      ministry_reference_number: `LD/ACQ/${startYear}/${210 + num}`,
      applicant_institution_ref: `${inst.prefix}/${startYear}/${100 + num}`,
      acquisition_ref: `DS/MTR/LA/${startYear}/${String(num).padStart(3, '0')}`,
      project_code: code,
      data_entry_completed: isDataEntered,
      data_entry_verified_date: isDataEntered ? '2026-10-18' : undefined,
    };
    Land_projects.push(project);

    // Create 1-2 representative parcels for entered projects (and 1 draft parcel for the first few pending ones)
    const parcelCount = isDataEntered ? (i % 3 === 0 ? 2 : 1) : i < 36 ? 1 : 0;
    for (let p = 0; p < parcelCount; p++) {
      const pIdx = land_parcel.length + 1;
      const parcelId = `PCL-${String(pIdx).padStart(3, '0')}`;
      const stageIdx = projStatus === 'Completed' ? 17 : Math.min(16, ((i * 2 + p * 3) % 15) + 2);
      const stage = STAGE_SEQUENCE[stageIdx];
      const statusDate =
        i % 4 === 0
          ? '2026-10-05' // Intentionally triggers overdue workflow alerts relative to Dec 2026
          : i % 3 === 0
          ? '2026-11-28'
          : '2026-11-12';

      const parcel: LandParcel = {
        id: parcelId,
        parcel_number: `${code}/L-${p + 1}`,
        project_id: project.id,
        lotNo: `Lot ${p + 1}`,
        block: `Block ${String.fromCharCode(65 + (i % 4))}`,
        surveyPlan: `PP Matara ${1840 + pIdx}`,
        village: gn,
        GnDivision: gn,
        land_extent: `${(10 + ((pIdx * 7) % 35)).toFixed(1)} Perches (0A-0R-${10 + ((pIdx * 7) % 35)}P)`,
        location: `${gn}, Matara Divisional Secretariat`,
        acquisition_reference: project.acquisition_ref,
        current_status: stage,
        status_date: statusDate,
        created_at: project.created_at,
        gazette_reference_no: project.gazette_number,
        preliminary_plan_no: `PP/MTR/${1840 + pIdx}`,
      };
      land_parcel.push(parcel);

      const ownerTemplate = OWNERS_POOL[pIdx % OWNERS_POOL.length];
      const personId = `PER-${String(pIdx).padStart(3, '0')}`;
      const person: LandPerson = {
        id: personId,
        parcel_id: parcelId,
        person_name: ownerTemplate.name,
        nic_number: ownerTemplate.nic,
        address: ownerTemplate.addr,
        contact_number: ownerTemplate.phone,
        current_status: stageIdx >= 10 ? 'Title Verified (Sec 10)' : 'Claimant Registered',
        status_date: statusDate,
        created_at: project.created_at,
        ownership_type: pIdx % 4 === 0 ? 'Co-Owner' : 'Sole Owner',
        ownership_share: pIdx % 4 === 0 ? '1/2 Share' : '100%',
      };
      Land_person.push(person);

      // Compensation & valuation for parcels at Valuation (13) or higher
      const compId = `CMP-${String(pIdx).padStart(3, '0')}`;
      if (stageIdx >= 12) {
        const landVal = (18 + (pIdx % 20)) * 250000;
        const bldgVal = pIdx % 2 === 0 ? 1450000 : 0;
        const cropVal = 85000;
        const total = landVal + bldgVal + cropVal;
        const isPaid = stageIdx >= 14;
        const comp: LandCompensation = {
          id: compId,
          parcel_id: parcelId,
          person_id: personId,
          compensation_amount: total,
          current_status: isPaid ? 'Paid' : stageIdx >= 13 ? 'Awarded' : 'Pending Valuation',
          status_date: statusDate,
          voucher_number: isPaid ? `VCH-MTR-${202600 + pIdx}` : '',
          payment_date: isPaid ? '2026-11-20' : '',
          notes: 'Assessed under Sections 45 & 46 of the Land Acquisition Act.',
          created_at: project.created_at,
          valuation_date: '2026-09-14',
          land_value: landVal,
          building_value: bldgVal,
          crop_value: cropVal,
          other_approved: 0,
        };
        land_compensation.push(comp);

        const intId = `INT-${String(pIdx).padStart(3, '0')}`;
        const interestAmt = Math.round(total * 0.07 * 0.5);
        const interest: LandInterest = {
          id: intId,
          parcel_id: parcelId,
          person_id: personId,
          interest_period_from: '2026-05-01',
          interest_period_to: '2026-11-01',
          interest_rate: 7,
          interest_amount: interestAmt,
          current_status: isPaid ? 'Paid' : 'Calculated',
          status_date: statusDate,
          voucher_number: isPaid ? `VCH-INT-${202600 + pIdx}` : '',
          payment_date: isPaid ? '2026-11-20' : '',
          notes: 'Statutory interest at 7% p.a. from possession/notice date.',
          created_at: project.created_at,
        };
        land_interest.push(interest);

        if (isPaid) {
          const pay: LandPayment = {
            id: `PAY-${String(pIdx).padStart(3, '0')}`,
            payment_reference: `MTR-PAY-2026-${String(pIdx).padStart(4, '0')}`,
            parcel_id: parcelId,
            person_id: personId,
            payment_type: 'Compensation',
            payment_date: '2026-11-20',
            amount: total,
            payment_method: 'Bank Transfer',
            bank_reference: `BOC-MTR-${88000 + pIdx}`,
            receipt_number: `RCP-${9900 + pIdx}`,
            voucher_number: `VCH-MTR-${202600 + pIdx}`,
            entered_by: 'Accounts Officer (Matara DS)',
            status: 'Completed',
            notes: 'Direct Treasury remittance verified.',
            created_at: '2026-11-20T11:30:00Z',
          };
          land_payments.push(pay);
        }
      }

      // Generate time-bound workflow alerts for active stages
      if (stageIdx < 17) {
        const nextStage = STAGE_SEQUENCE[Math.min(17, stageIdx + 1)];
        const allowedDays = stage === '05_SECTION_4' ? 14 : stage === '12_SECTION_10' ? 14 : stage === '13_VALUATION' ? 45 : 21;
        const enteredMs = Date.parse(statusDate);
        const dueDate = new Date(enteredMs + allowedDays * 86400000).toISOString().slice(0, 10);

        status_workflow_alerts.push({
          id: `ALR-${String(pIdx).padStart(3, '0')}`,
          workflow_code: `WF-${stage}`,
          project_id: project.id,
          parcel_id: parcelId,
          person_id: personId,
          compensation_id: stageIdx >= 12 ? compId : '',
          interest_id: '',
          latest_status: stage,
          next_status: nextStage,
          allowed_days: allowedDays,
          entered_date: statusDate,
          due_date: dueDate,
          is_completed: false,
          completed_by: '',
          completed_at: '',
          created_at: statusDate,
          updated_at: statusDate,
        });
      }

      const geo = buildParcelPolygon(pIdx);
      parcel_gis_media[parcelId] = {
        parcel_id: parcelId,
        centroid: geo.centroid,
        polygon: geo.polygon,
        kmlSourceName: `${parcel.parcel_number.replace(/\//g, '_')}.kml`,
        areaSqMeters: 253 + ((pIdx * 67) % 850),
        media: [],
      };
    }
  }

  return {
    Land_projects,
    land_parcel,
    Land_person,
    land_compensation,
    land_interest,
    land_payments,
    Users: [],
    notifications: [
      {
        id: 'NTF-001',
        notification_type: 'MILESTONE_OCT_31',
        record_id: 'ALL_PROJECTS',
        status_id: '30_OF_44_ENTERED',
        status_occurrence_id: '2026-10-31',
        is_dismissed: false,
        dismissed_by: '',
        dismissed_at: '',
        created_at: '2026-10-15T08:30:00Z',
        updated_at: '2026-10-15T08:30:00Z',
      },
    ],
    status_workflow_alerts,
    land_status_history: land_parcel.slice(0, 12).map((pcl, idx) => ({
      id: `HIS-${String(idx + 1).padStart(3, '0')}`,
      parcel_id: pcl.id,
      previous_status: '03_SECTION_2',
      new_status: pcl.current_status,
      status_date: pcl.status_date,
      action_note: 'Recorded in Matara Divisional Secretariat Land Acquisition Register.',
      created_at: pcl.created_at,
    })),
    land_parcel_person_stages: Land_person.slice(0, 12).map((per, idx) => ({
      id: `PPS-${String(idx + 1).padStart(3, '0')}`,
      parcel_id: per.parcel_id,
      person_id: per.id,
      current_status: per.current_status,
      status_date: per.status_date,
      created_at: per.created_at,
      updated_at: per.created_at,
    })),
    land_interest_status_history: land_interest.slice(0, 6).map((intItem, idx) => ({
      id: `ISH-${String(idx + 1).padStart(3, '0')}`,
      interest_id: intItem.id,
      status_id: intItem.current_status,
      status_date: intItem.status_date,
      created_at: intItem.created_at,
    })),
    Parcels_persons_deadlines: status_workflow_alerts.slice(0, 10).map((alr, idx) => ({
      id: `DDL-${String(idx + 1).padStart(3, '0')}`,
      parcel_id: alr.parcel_id,
      person_id: alr.person_id,
      deadline_description: `Statutory SLA for ${alr.latest_status} → ${alr.next_status}`,
      deadline_date: alr.due_date,
      is_acknowledged: false,
      acknowledged_by: '',
      acknowledged_at: '',
      created_at: alr.created_at,
      updated_at: alr.updated_at,
    })),
    audit_log: [
      {
        id: 'AUD-001',
        user_id: 'SYS-SEED',
        username: 'Subject Officer (Matara DS)',
        action: 'IMPORT_VERIFIED',
        module: 'Land_projects',
        record_id: 'BATCH-30',
        previous_value: '0 entered',
        new_value: '30/44 projects verified without modifying existing fields',
        created_at: '2026-10-18T14:20:00Z',
      },
    ],
    parcel_gis_media,
  };
}
