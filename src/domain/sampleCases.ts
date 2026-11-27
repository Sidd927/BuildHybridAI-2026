import type { CaseRecord, DocumentItem } from './types';

async function fetchFixtureAsBase64(path: string): Promise<{ base64: string; previewUrl: string } | null> {
  try {
    const res = await fetch(path);
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read fixture image'));
      reader.readAsDataURL(blob);
    });
    const base64 = dataUrl.split(',')[1] ?? '';
    return { base64, previewUrl: dataUrl };
  } catch {
    return null;
  }
}

export async function buildSampleMedicaidPacket(): Promise<CaseRecord> {
  const [noticeImg, paystubImg, volImg] = await Promise.all([
    fetchFixtureAsBase64('/fixtures/notice.png'),
    fetchFixtureAsBase64('/fixtures/paystub.png'),
    fetchFixtureAsBase64('/fixtures/volunteer-letter.png'),
  ]);

  const now = new Date().toISOString();
  const documents: DocumentItem[] = [
    {
      id: 'doc_sample_notice',
      name: 'Medicaid Verification Notice (notice.png)',
      kind: noticeImg ? 'image' : 'text',
      textSource: 'sample_transcript',
      mimeType: noticeImg ? 'image/png' : 'text/plain',
      imageBase64: noticeImg?.base64,
      imagePreviewUrl: noticeImg?.previewUrl,
      rawText: `STATE DEPARTMENT OF MEDICAID SERVICES
Eligibility Processing Center
P.O. Box 18820, Columbus, OH 43218
Notice date: November 9, 2026
Case number: 3307-118-2290
Individual ID: 9920 4471 08

Maria L. Alvarez
1884 Oak Hollow Dr, Apt 3B
Columbus, OH 43211

RE: Request for Verification — Community Engagement Requirement

Beginning January 1, 2027, adults ages 19 through 64 enrolled in the Group VIII (expansion) category must show at least 80 hours per month of work, community service, a work program, or half-time school enrollment, or monthly income of at least $580, unless they qualify for an exemption.

We were not able to verify your activities for the month of October 2026 using the data sources available to us.

What you need to do: Send us proof of your hours or income for October 2026, or tell us if you believe you qualify for an exemption (for example: you are pregnant, a parent or caretaker of a child age 13 or younger, medically frail, or enrolled in a substance use treatment program).

Deadline: December 9, 2026. If we do not receive this information by the deadline, your coverage may end on December 31, 2026.

Acceptable proof includes pay stubs, a signed letter from your employer, a signed statement from the organization where you volunteer showing dates and hours, or school enrollment records. You can submit online at the benefits portal, by fax to (614) 555-0142, or by mail to the address above.

You have the right to request a fair hearing if you disagree with a decision. Call (800) 555-0199 for help in any language.`,
      addedAt: now,
    },
    {
      id: 'doc_sample_paystub',
      name: 'October Paystub (paystub.png)',
      kind: paystubImg ? 'image' : 'text',
      textSource: 'sample_transcript',
      mimeType: paystubImg ? 'image/png' : 'text/plain',
      imageBase64: paystubImg?.base64,
      imagePreviewUrl: paystubImg?.previewUrl,
      rawText: `Riverside Grocery Co-op
412 Elm Street, Columbus, OH 43215
EARNINGS STATEMENT
Check #: 004417
Pay date: 10/31/2026

Employee: Maria L. Alvarez
1884 Oak Hollow Dr, Apt 3B
Columbus, OH 43211
Employee ID: 77821
SSN: XXX-XX-4821
Pay period: 10/16/2026 - 10/31/2026

Regular $14.25 46.50 $662.63
Overtime $21.38 2.00 $42.76
Gross pay 48.50 $705.39

Deductions This period: Federal income tax $38.12, Social Security $43.73, Medicare $10.23, Ohio state tax $12.70.
Net pay $600.61

Direct deposit to account ending ••••3390 · Routing 044000037`,
      addedAt: now,
    },
    {
      id: 'doc_sample_volunteer',
      name: 'Food Pantry Volunteer Letter (volunteer-letter.png)',
      kind: volImg ? 'image' : 'text',
      textSource: 'sample_transcript',
      mimeType: volImg ? 'image/png' : 'text/plain',
      imageBase64: volImg?.base64,
      imagePreviewUrl: volImg?.previewUrl,
      rawText: `Eastside Community Food Pantry
90 Linden Ave, Columbus, OH 43219 · (614) 555-0177

November 3, 2026

To whom it may concern,

This letter confirms that Maria L. Alvarez volunteered at our food pantry during October 2026 on the following dates:
Oct 4, 2026: 5 hours
Oct 11, 2026: 5 hours
Oct 18, 2026: 6 hours
Oct 25, 2026: 4 hours
Total 20 hours

Ms. Alvarez sorted donations and helped distribute food to families. Please contact me with any questions.

Sincerely,
Daniel Okafor
Volunteer Coordinator`,
      addedAt: now,
    },
  ];

  return {
    id: `case_benefits_${Date.now()}`,
    title: 'Ohio Medicaid Verification — October 2026 Packet',
    track: 'benefits',
    jurisdiction: 'Columbus, Ohio',
    documents,
    tokenVault: {},
    telemetry: [],
    queuedForCloudSync: false,
    updatedAt: now,
  };
}

export function buildSampleHousingCase(): CaseRecord {
  const now = new Date().toISOString();
  return {
    id: `case_housing_${Date.now()}`,
    title: '3-Day Notice & Lease Fee Review',
    track: 'housing',
    jurisdiction: 'Cleveland, Ohio',
    documents: [
      {
        id: 'doc_housing_notice',
        name: 'Notice to Leave Premises & Lease Excerpt',
        kind: 'text',
        textSource: 'sample_transcript',
        mimeType: 'text/plain',
        rawText: `NOTICE TO LEAVE THE PREMISES (3-DAY NOTICE)
Landlord: Harborview Residential LLC, 880 Euclid Ave, Cleveland, OH 44115
Tenant: Jordan M. Reyes
Address: 2145 Brookside Ln, Apt 4C, Cleveland, OH 44109
Case reference #: HVR-2026-884
Email: jordan.reyes@example.org | Phone: (216) 555-0184

Date of Notice: November 24, 2026
You are hereby notified to leave the above premises due to alleged unpaid balance.
Monthly rent of $1,150.00 was due November 1, 2026. Landlord demands $1,150.00 plus a late fee of $275.00 (total $1,425.00).
Deadline: November 29, 2026. If you do not cure or vacate by November 29, 2026, eviction filing may proceed.

Note from Tenant: Tenant sent written repair notice on November 3, 2026 regarding broken bedroom radiator heat (54°F indoors) and paid $600 partial check #412 on November 12, 2026 which landlord has not credited above.`,
        addedAt: now,
      },
    ],
    tokenVault: {},
    telemetry: [],
    queuedForCloudSync: false,
    updatedAt: now,
  };
}

export function buildSampleWageCase(): CaseRecord {
  const now = new Date().toISOString();
  return {
    id: `case_wages_${Date.now()}`,
    title: 'Warehouse Overtime & Paystub Audit',
    track: 'wages',
    jurisdiction: 'Chicago, Illinois',
    documents: [
      {
        id: 'doc_wage_paystub',
        name: 'Biweekly Paystub — Midwest Fulfillment',
        kind: 'text',
        textSource: 'sample_transcript',
        mimeType: 'text/plain',
        rawText: `MIDWEST LOGISTICS & FULFILLMENT INC.
EARNINGS STATEMENT
Check #: 991204
Pay date: 11/20/2026
Employee: Devon K. Brooks
742 W Fulton St, Apt 2F, Chicago, IL 60661
Employee ID: MLF-4092
SSN: 123-45-6789

Regular $18.00 40.00 $720.00
Overtime $18.00 8.50 $153.00
Gross pay 48.50 $873.00

Direct deposit to account ending ••••8812 · Routing 071000013
Note: Supervisor also instructed workers to complete 25-minute mandatory pre-shift scanner checks off the clock (approx 4.0 hours unpaid over 2 weeks).
Deadline: November 30, 2026 to dispute payroll cycle before annual closing.`,
        addedAt: now,
      },
    ],
    tokenVault: {},
    telemetry: [],
    queuedForCloudSync: false,
    updatedAt: now,
  };
}
