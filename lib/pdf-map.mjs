// Field map for VA Form 21-22a (JUL 2023 revision).
//
// Names come straight from the PDF's AcroForm and were verified against the
// printed labels by coordinate matching (scripts/dump-widgets.mjs +
// scripts/extract-text.mjs). Two traps found during that pass:
//  - "Veterans_Service_Number_If_Applicable[0]" sits under the "3. VA FILE
//    NUMBER" label; the real service-number box is index [1].
//  - Veteran email is E_Mail_Address_Optional[1]; [0] is the claimant's.

const P = 'form1[0].#subform[0].';
const P2 = 'form1[0].#subform[1].';
const P3 = 'form1[0].#subform[2].';

export const FIELDS = {
  veteran: {
    firstName: P + 'Veterans_First_Name[0]',
    middleInitial: P + 'Veterans_Middle_Initial[0]',
    lastName: P + 'Veterans_Last_Name[0]',
    ssn3: P + 'SocialSecurityNumber_FirstThreeNumbers[0]',
    ssn2: P + 'SocialSecurityNumber_SecondTwoNumbers[0]',
    ssn4: P + 'SocialSecurityNumber_LastFourNumbers[0]',
    vaFileNumber: P + 'Veterans_Service_Number_If_Applicable[0]', // item 3, mislabeled in the PDF
    dobMonth: P + 'Date_Of_Birth_Month[0]',
    dobDay: P + 'Date_Of_Birth_Day[0]',
    dobYear: P + 'Date_Of_Birth_Year[0]',
    serviceNumber: P + 'Veterans_Service_Number_If_Applicable[1]', // item 5
    branchRadio: P + 'RadioButtonList[1]',
    street: P + 'MailingAddress_NumberAndStreet[0]',
    apt: P + 'MailingAddress_ApartmentOrUnitNumber[0]',
    city: P + 'MailingAddress_City[0]',
    state: P + 'MailingAddress_StateOrProvince[0]',
    country: P + 'MailingAddress_Country[0]',
    zip5: P + 'MailingAddress_ZIPOrPostalCode_FirstFiveNumbers[0]',
    zip4: P + 'MailingAddress_ZIPOrPostalCode_LastFourNumbers[0]',
    phoneArea: P + 'Telephone_Number_Area_Code[1]',
    phoneMiddle: P + 'Telephone_Middle_Three_Numbers[0]',
    phoneLast4: P + 'Telephone_Last_Four_Numbers[1]',
    intlPhone: P + 'International_Telephone_Number_If_Applicable[0]',
    email: P + 'E_Mail_Address_Optional[1]',
  },

  // SSN header boxes repeated at the top of pages 2 and 3.
  ssnHeaders: [
    { ssn3: P2 + 'SocialSecurityNumber_FirstThreeNumbers[1]', ssn2: P2 + 'SocialSecurityNumber_SecondTwoNumbers[1]', ssn4: P2 + 'SocialSecurityNumber_LastFourNumbers[1]' },
    { ssn3: P3 + 'SocialSecurityNumber_FirstThreeNumbers[2]', ssn2: P3 + 'SocialSecurityNumber_SecondTwoNumbers[2]', ssn4: P3 + 'SocialSecurityNumber_LastFourNumbers[2]' },
  ],

  representative: {
    firstName: P + 'Name_Of_Individual_Appointed_As_Representative_First_Name[0]',
    middleInitial: P + 'Middle_Initial[0]',
    lastName: P + 'Last_Name[0]',
    typeRadio: P + 'RadioButtonList[0]', // 16B
    vsoOrganization: P + 'Specify_Organization[0]',
    street: P2 + 'MailingAddress_NumberAndStreet[2]',
    apt: P2 + 'MailingAddress_ApartmentOrUnitNumber[2]',
    city: P2 + 'MailingAddress_City[2]',
    state: P2 + 'MailingAddress_StateOrProvince[2]',
    country: P2 + 'MailingAddress_Country[2]',
    zip5: P2 + 'MailingAddress_ZIPOrPostalCode_FirstFiveNumbers[2]',
    zip4: P2 + 'MailingAddress_ZIPOrPostalCode_LastFourNumbers[2]',
    phoneArea: P2 + 'Telephone_Number_Area_Code[2]',
    phoneMiddle: P2 + 'Telephone_Middle_Three_Numbers[1]',
    phoneLast4: P2 + 'Telephone_Last_Four_Numbers[2]',
    email: P2 + 'E_Mail_Address_Of_Individual_Appointed_As_Claimants_Representative_Optional[0]',
  },

  authorizations: {
    discloseToFirmStaff: P2 + 'Checkbox_I_Authorize_VA_To_Disclose_All_My_Records_Other_Than_As_Provided_In_Items_20_And_21[0]', // 19a
    firmName: P2 + 'Provide_The_Name_Of_The_Firm_Or_Organization_Here[0]',
    discloseToAdminStaff: P2 + 'Checkbox_I_Authorize_VA_To_Disclose_All_My_Records_Other_Than_As_Provided_In_Items_20_And_21[1]', // 19b
    adminStaffNames: P2 + 'Provide_The_Names_Of_The_Individuals_Here[0]',
    sensitiveRecords: P2 + 'AuthorizationForRepAccessToRecords[0]', // item 20 (38 U.S.C. 7332)
    addressChange: P2 + 'AuthorizationForRepActClaimantsBehalf[0]', // item 22
  },

  // Item 23A/B — the veteran/claimant signature that is always required.
  // 17A/18A (page 2) are only for §14.630 representation and stay blank.
  veteranSignature: {
    // Widget rect of SignatureField1[3] on page 3 (x, y bottom-left, w, h).
    rect: { page: 2, x: 35, y: 623, w: 352, h: 24 },
    dateMonth: P3 + 'Date_Signed_Month[3]',
    dateDay: P3 + 'Date_Signed_Day[3]',
    dateYear: P3 + 'Date_Signed_Year[3]',
  },
};

// Item 6 branch radios: appearance-state names confirmed by widget/label
// coordinate matching on page 1.
export const BRANCH_AP_VALUES = {
  army: '0',
  navy: '1',
  air_force: '2',
  marine_corps: '3',
  coast_guard: '4',
  space_force: '5',
  noaa: '6',
  usphs: '7',
};

// Item 16B: 0=attorney, 1=agent, 2=individual under §14.630, 3=VSO rep.
export const REP_TYPE_AP_VALUES = {
  attorney: '0',
  agent: '1',
  individual_14_630: '2',
  vso_representative: '3',
};
