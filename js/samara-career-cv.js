/* Samara Website v2.6.21 (20-12-2026) — CSS fix: Continue / Start fresh box now disappears when tapped.
   v2.6.20 (20-12-2026) — fix: "Proceed with your Application" did nothing while a saved draft was waiting
   ("Continue your application?"); it now takes the applicant to that box (highlighted) with a note.
   v2.6.19 (20-12-2026) — "Fill the form myself" is now step by step: only the current part is open;
   "Next →" checks that part's required fields and opens the next one; Submit appears after the last part.
   v2.6.18 (20-12-2026) — "Proceed with your Application" button under the verified-mobile bar.
   v2.6.17 (20-12-2026) — fix: the OTP code box was wiped every second during the 30-s resend countdown.
   v2.6.16 (20-12-2026) — mobile OTP is now the COMPULSORY first step: the application (Quick apply / full form)
   opens only after the mobile number is verified on WhatsApp; the verified number is locked in the form ("Change number"
   restarts the check). No WhatsApp → call Samara HR (Admin, 20-12-2026).
   v2.6.15 (18-12-2026) — WhatsApp OTP check of the mobile number (Edge Function
   career-mobile-otp, SQL 584; not verified = still allowed, HR sees a tag) + auto-save & resume on this device.
   v2.6.14 (18-12-2026) — adds the English | தமிழ் switch above the form.
   v2.6.13 (18-12-2026) — Careers: two ways to apply, in English or Tamil.
   1. "Quick apply with my CV": the CV is read by the Supabase Edge Function career-cv-autofill (Gemini);
      everything found is filled into the application form, then ONLY the missing details are asked,
      one question at a time, then photo / ID proof and the declaration.
   2. "Fill the form myself": the existing full application form.
   Both submit through the same form and the same submit code in js/app.js (one application record).
   Language: follows the website's English | தமிழ் switch (html lang, set by js/app.js). Only what is SHOWN
   is translated — every stored value stays in English (option values are pinned), so Samara HR / ERP
   records are unchanged. Names, addresses etc. must be typed in English letters (Tamil letters blocked). */
(function () {
  "use strict";
  const form = document.querySelector("#career-form");
  const section = document.querySelector("#career-application");
  if (!form || !section) return;
  const cfg = window.SAMARA_PUBLIC_CONFIG || {};
  const ENDPOINT = (cfg.supabaseUrl || "https://askalabwtlrnoodinayq.supabase.co") + "/functions/v1/career-cv-autofill";
  const FORM_LANGS = ["Tamil", "English", "Malayalam", "Telugu"];
  const MAX_FILE = 10 * 1024 * 1024;
  const TAMIL_LETTERS = /[\u0B80-\u0BFF]/;
  const el = (name) => form.elements[name];
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const lang = () => (document.documentElement.lang || "").toLowerCase().startsWith("ta") ? "ta" : "en";

  /* =====================================================================
     1. Translations
     ===================================================================== */
  // Text of the existing full form (English as written in careers.html / js/app.js → Tamil). Display only.
  const FORM_TA = {
    "100% Online Recruitment": "100% ஆன்லைன் பணியமர்த்தல்",
    "Samara Online Employment Application": "சமரா ஆன்லைன் வேலை விண்ணப்பம்",
    "This application mirrors the Samara Employee Master so that, after selection, your verified information can be transferred directly into the employee record.": "இந்த விண்ணப்பம் சமரா ஊழியர் பதிவேட்டை (Employee Master) ஒத்தது. தேர்வான பிறகு, சரிபார்க்கப்பட்ட உங்கள் விவரங்கள் நேரடியாக ஊழியர் பதிவில் சேர்க்கப்படும்.",
    "No offline or paper applications are accepted.": "நேரடியாகவோ காகிதத்திலோ தரும் விண்ணப்பங்கள் ஏற்றுக்கொள்ளப்படாது.",
    "ONLINE APPLICATIONS ONLY": "ஆன்லைன் விண்ணப்பங்கள் மட்டுமே",
    "Please complete this form yourself and upload the requested documents. Walk-in CVs, paper forms and offline applications are not processed.": "இந்தப் படிவத்தை நீங்களே நிரப்பி, கேட்கப்பட்ட ஆவணங்களைப் பதிவேற்றுங்கள். நேரில் கொண்டு வரும் CV-கள், காகிதப் படிவங்கள், ஆஃப்லைன் விண்ணப்பங்கள் பரிசீலிக்கப்படாது.",
    "Identity & Contact Details": "அடையாளம் & தொடர்பு விவரங்கள்",
    "These fields correspond directly with Samara Employee Master.": "இந்த விவரங்கள் நேரடியாக சமரா ஊழியர் பதிவேட்டில் சேரும்.",
    "Title / Salutation": "முன்னொட்டு (Mr. / Ms. / Mrs.)",
    "Gender": "பாலினம்",
    "Applicant Name": "விண்ணப்பதாரர் பெயர்",
    "Father / Mother / Guardian Name": "தந்தை / தாய் / பாதுகாவலர் பெயர்",
    "Date of Birth": "பிறந்த தேதி",
    "Blood Group": "இரத்த வகை",
    "Mobile Number": "மொபைல் எண்",
    "Father / Mother / Guardian Mobile No.": "தந்தை / தாய் / பாதுகாவலர் மொபைல் எண்",
    "ID Card Type": "அடையாள அட்டை வகை",
    "ID Card Number": "அடையாள அட்டை எண்",
    "Position & Employment Details": "பணி & வேலை விவரங்கள்",
    "Choose the department and designation for which you are applying.": "நீங்கள் விண்ணப்பிக்கும் துறையையும் பதவியையும் தேர்ந்தெடுங்கள்.",
    "Department": "துறை",
    "Designation": "பதவி",
    "Experience Level": "அனுபவ நிலை",
    "Qualification": "கல்வித் தகுதி",
    "Reference Source": "சமரா பற்றி எப்படித் தெரியும்?",
    "Last Institution": "கடைசியாகப் படித்த நிறுவனம்",
    "Course Details": "படிப்பு விவரம்",
    "Previous Working Place": "முன்பு வேலை செய்த இடம்",
    "Reference Name": "பரிந்துரைத்தவர் பெயர்",
    "Reference Mobile No.": "பரிந்துரைத்தவர் மொபைல் எண்",
    "Total Experience": "மொத்த அனுபவம்",
    "Current Monthly Salary": "தற்போதைய மாதச் சம்பளம்",
    "Expected Monthly Salary": "எதிர்பார்க்கும் மாதச் சம்பளம்",
    "Notice Period": "Notice period (வேலையில் சேர ஆகும் காலம்)",
    "Current Residential Address": "தற்போதைய வீட்டு முகவரி",
    "Your present place of residence.": "நீங்கள் இப்போது வசிக்கும் இடம்.",
    "State": "மாநிலம்",
    "District": "மாவட்டம்",
    "Taluk": "தாலுகா",
    "Village / Town / City": "ஊர் / நகரம்",
    "Locality / Area": "பகுதி",
    "Street Name": "தெரு பெயர்",
    "House / Door No.": "வீட்டு எண் / கதவு எண்",
    "Apartment / Building Name": "அடுக்குமாடி / கட்டடப் பெயர்",
    "Flat No.": "Flat எண்",
    "Landmark": "அடையாளக் குறி (Landmark)",
    "PIN Code": "PIN code",
    "Complete Current Address": "முழு தற்போதைய முகவரி",
    "Permanent Residential Address": "நிரந்தர வீட்டு முகவரி",
    "Your permanent/native residential address.": "உங்கள் நிரந்தர / சொந்த ஊர் முகவரி.",
    "Permanent Address is the same as Current Address": "நிரந்தர முகவரியும் தற்போதைய முகவரியும் ஒன்றே",
    "Complete Permanent Address": "முழு நிரந்தர முகவரி",
    "Additional Details": "கூடுதல் விவரங்கள்",
    "Provide only the additional information relevant to your application.": "உங்கள் விண்ணப்பத்துக்குத் தேவையான கூடுதல் விவரங்களை மட்டும் தாருங்கள்.",
    "Languages Known": "தெரிந்த மொழிகள்",
    "Selected Languages:": "தேர்ந்தெடுத்த மொழிகள்:",
    "None": "இல்லை",
    "Other Language": "மற்ற மொழி",
    "Other Skills": "மற்ற திறமைகள்",
    "Driving": "வாகனம் ஓட்டுதல்",
    "Have Valid Driving Licence?": "செல்லுபடியான Driving Licence உள்ளதா?",
    "Nursing Departments Worked In": "வேலை செய்த Nursing பிரிவுகள்",
    "For experienced nursing candidates only. Tick all applicable departments.": "அனுபவம் உள்ள நர்சிங் விண்ணப்பதாரர்களுக்கு மட்டும். பொருந்தும் அனைத்தையும் டிக் செய்யுங்கள்.",
    "Other": "மற்றவை",
    "Other Nursing Department": "மற்ற Nursing பிரிவு",
    "Photo, Resume & Employee Documents": "புகைப்படம், CV & ஊழியர் ஆவணங்கள்",
    "These correspond with the documents maintained in Samara Employee Master. Maximum 10 MB per file.": "இவை சமரா ஊழியர் பதிவேட்டில் வைக்கப்படும் ஆவணங்கள். ஒவ்வொரு கோப்பும் அதிகபட்சம் 10 MB.",
    "Resume / CV": "CV / Resume",
    "Mandatory for recruitment": "பணியமர்த்தலுக்குக் கட்டாயம்",
    "No file selected": "கோப்பு எதுவும் தேர்ந்தெடுக்கவில்லை",
    "Employee Photo": "புகைப்படம்",
    "Passport-style photograph": "பாஸ்போர்ட் அளவு புகைப்படம்",
    "ID Card / Identity Proof": "அடையாள அட்டை / அடையாளச் சான்று",
    "Aadhaar / PAN / other selected ID": "Aadhaar / PAN / தேர்ந்தெடுத்த மற்ற ID",
    "Qualification Certificates": "கல்விச் சான்றிதழ்கள்",
    "Qualification / professional registration certificate": "கல்வி / தொழில்முறைப் பதிவுச் சான்றிதழ்",
    "Experience / Previous Employment Certificate": "அனுபவம் / முந்தைய வேலைச் சான்றிதழ்",
    "Previous employment / experience proof": "முந்தைய வேலை / அனுபவச் சான்று",
    "Other Certificate": "மற்ற சான்றிதழ்",
    "Any additional relevant certificate": "தொடர்புடைய வேறு ஏதாவது சான்றிதழ்",
    "Declaration": "உறுதிமொழி",
    "Submission is entirely online.": "சமர்ப்பிப்பது முழுவதும் ஆன்லைனில்.",
    "I declare that the information furnished above is true and complete to the best of my knowledge. I understand that Samara recruitment is processed online and authorise Samara Health Care LLP to verify the submitted information and contact me regarding employment.": "மேலே கொடுத்துள்ள விவரங்கள் எனக்குத் தெரிந்தவரை உண்மையானவை, முழுமையானவை என்று உறுதியளிக்கிறேன். சமரா பணியமர்த்தல் ஆன்லைனில் நடைபெறும் என்பதை அறிவேன்; நான் கொடுத்த விவரங்களைச் சரிபார்க்கவும், வேலை தொடர்பாக என்னைத் தொடர்புகொள்ளவும் Samara Health Care LLP-க்கு அனுமதி அளிக்கிறேன்.",
    "Application ID will be generated automatically.": "விண்ணப்ப எண் (Application ID) தானாக உருவாகும்.",
    "After selection, verified details can be transferred directly to Employee Master.": "தேர்வான பிறகு, சரிபார்க்கப்பட்ட விவரங்கள் நேரடியாக ஊழியர் பதிவேட்டில் சேர்க்கப்படும்.",
    "Submit Online Application": "விண்ணப்பத்தைச் சமர்ப்பிக்க",
    "Submitting securely…": "பாதுகாப்பாகச் சமர்ப்பிக்கப்படுகிறது…",
  };
  const PLACEHOLDER_TA = {
    "Full name as per records": "சான்றிதழ்களில் உள்ளபடி முழுப் பெயர் (ஆங்கில எழுத்துகளில்)",
    "10-digit mobile number": "10 இலக்க மொபைல் எண்",
    "Example: B.Sc Nursing / GNM / ANM": "உதாரணம்: B.Sc Nursing / GNM / ANM",
    "College / university / training institution": "கல்லூரி / பல்கலைக்கழகம் / பயிற்சி நிறுவனம் (ஆங்கில எழுத்துகளில்)",
    "Example: B.Sc Nursing, 2026": "உதாரணம்: B.Sc Nursing, 2026",
    "Hospital / facility / organisation": "மருத்துவமனை / நிறுவனம் (ஆங்கில எழுத்துகளில்)",
    "Name of friend / relative / senior": "நண்பர் / உறவினர் / சீனியர் பெயர் (ஆங்கில எழுத்துகளில்)",
    "Example: 4 years 6 months": "உதாரணம்: 4 years 6 months",
    "Composed automatically": "தானாக உருவாகும்",
    "Specify language": "மொழியைக் குறிப்பிடுங்கள் (ஆங்கில எழுத்துகளில்)",
    "Any other relevant skills": "தொடர்புடைய வேறு திறமைகள் (ஆங்கில எழுத்துகளில்)",
    "Specify department": "பிரிவைக் குறிப்பிடுங்கள்",
  };
  const OPTION_TA = {
    "Select gender first": "முதலில் பாலினத்தைத் தேர்ந்தெடுங்கள்", "Select gender": "பாலினத்தைத் தேர்ந்தெடுங்கள்",
    "Select salutation": "முன்னொட்டைத் தேர்ந்தெடுங்கள்",
    "Male": "ஆண்", "Female": "பெண்", "Other / Prefer to self-describe": "மற்றவர்",
    "Select blood group": "இரத்த வகையைத் தேர்ந்தெடுங்கள்", "Unknown": "தெரியாது",
    "Voter ID": "வாக்காளர் அட்டை (Voter ID)", "Other": "மற்றவை",
    "Select department": "துறையைத் தேர்ந்தெடுங்கள்", "Select department first": "முதலில் துறையைத் தேர்ந்தெடுங்கள்",
    "Nursing": "நர்சிங் (Nursing)", "Caregiving": "பராமரிப்பு (Caregiving)", "Medical": "மருத்துவம் (Medical)",
    "Physiotherapy & Rehabilitation": "பிசியோதெரபி & மறுவாழ்வு", "Housekeeping": "வீட்டுப் பராமரிப்பு (Housekeeping)",
    "Food & Kitchen": "உணவு & சமையலறை", "Administration": "நிர்வாகம் (Administration)",
    "Operations": "செயல்பாடுகள் (Operations)", "Accounts & Finance": "கணக்கு & நிதி (Accounts)",
    "Maintenance": "பராமரிப்புப் பணி (Maintenance)", "Security": "பாதுகாப்பு (Security)",
    "Transport": "போக்குவரத்து (Transport)", "Marketing & Outreach": "மார்க்கெட்டிங் (Marketing)",
    "Select designation": "பதவியைத் தேர்ந்தெடுங்கள்",
    "Senior Caregiver": "மூத்த பராமரிப்பாளர் (Senior Caregiver)", "Caregiver": "பராமரிப்பாளர் (Caregiver)",
    "Nursing Assistant": "நர்சிங் உதவியாளர் (Nursing Assistant)", "Housekeeping Staff": "Housekeeping பணியாளர்",
    "Laundry Staff": "சலவைப் பணியாளர் (Laundry)", "Cook": "சமையலர் (Cook)", "Kitchen Assistant": "சமையல் உதவியாளர்",
    "Food Service Assistant": "உணவு பரிமாறும் உதவியாளர்", "Receptionist": "வரவேற்பாளர் (Receptionist)",
    "Security Guard": "காவலர் (Security Guard)", "Driver": "ஓட்டுநர் (Driver)",
    "General Application": "பொது விண்ணப்பம்", "Volunteer": "தன்னார்வலர் (Volunteer)",
    "Select Fresher / Experienced": "Fresher / அனுபவம் உள்ளவர் — தேர்ந்தெடுங்கள்",
    "Fresher": "Fresher (புதியவர்)", "Experienced": "அனுபவம் உள்ளவர்",
    "Select source": "தேர்ந்தெடுங்கள்", "Online Search": "ஆன்லைன் தேடல் (Google)",
    "Friends / Relatives / Seniors": "நண்பர்கள் / உறவினர்கள் / சீனியர்கள்", "Colleagues": "உடன் பணியாளர்கள்",
    "Samara Website / Direct Call": "சமரா இணையதளம் / நேரடி அழைப்பு", "Campus Interview": "கல்லூரி நேர்காணல் (Campus)",
    "Social Media": "சமூக ஊடகம் (Facebook / Instagram / YouTube)",
    "Immediate": "உடனே", "Within 15 days": "15 நாட்களுக்குள்", "Within 30 days": "30 நாட்களுக்குள்", "More than 30 days": "30 நாட்களுக்கு மேல்",
    "Tamil Nadu": "தமிழ்நாடு", "Select district first": "முதலில் மாவட்டத்தைத் தேர்ந்தெடுங்கள்",
    "Select district": "மாவட்டத்தைத் தேர்ந்தெடுங்கள்", "Select taluk": "தாலுகாவைத் தேர்ந்தெடுங்கள்",
    "Select a language to add": "சேர்க்க வேண்டிய மொழியைத் தேர்ந்தெடுங்கள்",
    "Tamil": "தமிழ்", "English": "ஆங்கிலம்", "Malayalam": "மலையாளம்", "Telugu": "தெலுங்கு", "Others": "மற்றவை",
    "Select": "தேர்ந்தெடுங்கள்", "Yes": "ஆம்", "No": "இல்லை",
  };
  const STATUS_TA = {
    "Please correct the identity / contact details before submitting.": "சமர்ப்பிக்கும் முன் அடையாள / தொடர்பு விவரங்களைச் சரிசெய்யுங்கள்.",
    "Please complete all mandatory fields before submitting.": "சமர்ப்பிக்கும் முன் கட்டாய விவரங்கள் அனைத்தையும் நிரப்புங்கள்.",
    "Uploading your employee documents securely…": "உங்கள் ஆவணங்கள் பாதுகாப்பாகப் பதிவேற்றப்படுகின்றன…",
    "Saving your online application to Samara HR…": "உங்கள் விண்ணப்பம் சமரா HR-இல் சேமிக்கப்படுகிறது…",
  };

  // Quick-apply (chooser + wizard) texts.
  const UI = {
    en: {
      chooseTitle: "How would you like to apply?", chooseSub: "Choose one — both reach Samara HR the same way.",
      cvTitle: "Quick apply with my CV",
      cvText: "Upload your CV (PDF, Word .docx or a clear photo). We fill in everything from it and ask you <b>only what is missing</b>, one question at a time.",
      cvBtn: "Upload my CV", cvBusy: "Reading your CV…",
      manTitle: "Fill the form myself", manText: "No CV handy? Fill the full application form and upload your documents.",
      manBtn: "Open the application form",
      switchText: "Filling the full form.", switchBtn: "Have a CV? Quick apply instead",
      reading: "Reading your CV — this takes about 10–20 seconds…",
      tooBig: "This file is larger than 8 MB. Please upload a smaller CV.",
      oldDoc: "Your CV is attached, but old Word (.doc) files can't be read. Please upload a PDF / .docx / photo of the CV, or {full}.",
      readFail: "We couldn't read this CV. Your CV is attached — you can {full} or try another file.",
      fillYourself: "fill the form yourself",
      found: "{n} details filled from your CV — tap to check",
      foundFix: "Something wrong? {link}", foundFixLink: "Correct it in the full form",
      foundHead: "Now just answer the few details that were not in your CV:",
      foundNone: "We couldn't find much in your CV — we'll ask you the details one by one.",
      progress: "Question {i} of about {n}", last: "Last step",
      back: "‹ Back", next: "Next ›", skip: "Skip", optional: "(optional)",
      foot: "Prefer to see everything at once? {link} — your details stay filled in.", footLink: "Open the full form",
      prevFirst: "Please answer the previous question first.", selected: "Selected:",
      sameYes: "Yes, same address", sameNo: "No, it is different", otherLangs: "Other languages (optional)",
      errReq: "Please answer this question (it is mandatory).", errFile: "Please choose a file.",
      errBig: "This file is larger than 10 MB.", errMobile: "Please enter a valid 10-digit mobile number.",
      errSame: "This must be different from your own mobile number.", errEmail: "Please enter a valid email ID.",
      errPin: "Please enter the 6-digit PIN code.", errLatin: "Please type this in English letters (as in your certificates).",
      errDecl: "Please tick the declaration to submit.", oneMore: "One more detail is needed:",
      checkTitle: "Please check and submit", checkFix: "Need to change something? {link}",
      submit: "Submit application", submitting: "Submitting…",
      sName: "Name", sMobile: "Mobile", sEmail: "Email", sFor: "Applying for", sQual: "Qualification",
      sExp: "Experience", sAddr: "Current address", sDocs: "Documents",
      latinNote: "",
      otpTitle: "Confirm your mobile number", otpIntro: "We'll send a 6-digit code to your WhatsApp {num}.",
      otpSend: "Send code on WhatsApp", otpSending: "Sending…", otpEnter: "Enter the 6-digit code sent to WhatsApp {num}",
      otpVerify: "Verify", otpVerifying: "Checking…", otpResendIn: "Resend code in {s} s", otpResend: "Resend code",
      otpChange: "Change number", otpSkip: "No code / no WhatsApp? Continue without verifying",
      otpDone: "✓ Mobile number verified on WhatsApp", otpOptional: "Optional — helps Samara HR reach you quickly.",
      otpNeedMobile: "Enter your 10-digit mobile number above to verify it on WhatsApp.",
      otpErr_too_many: "Too many codes requested. Please try again after 15 minutes.",
      otpErr_wrong_code: "This code is not correct. Please check and try again.",
      otpErr_expired: "This code has expired. Please send a new one.", otpErr_used: "This code has expired. Please send a new one.",
      otpErr_not_found: "This code has expired. Please send a new one.",
      otpErr_too_many_attempts: "Too many wrong tries. Please send a new code.",
      otpErr_send_failed: "We couldn't send a code to this WhatsApp number. Check the number, or continue without verifying.",
      otpErr_bad_mobile: "Please enter a valid 10-digit mobile number.", otpErr_bad_code: "Enter the 6-digit code.",
      otpErr_generic: "Something went wrong. Please try again.",
      draftTitle: "Continue your application?", draftText: "You started an application on this device on {when}. Continue where you left off, or start fresh.",
      draftContinue: "Continue", draftFresh: "Start fresh",
      autosaveNote: "Your progress is saved automatically on this device for 7 days.",
    },
    ta: {
      chooseTitle: "எப்படி விண்ணப்பிக்க விரும்புகிறீர்கள்?", chooseSub: "ஏதாவது ஒன்றைத் தேர்ந்தெடுங்கள் — இரண்டுமே சமரா HR-க்கு ஒரே மாதிரி வந்து சேரும்.",
      cvTitle: "என் CV மூலம் விரைவாக விண்ணப்பிக்க",
      cvText: "உங்கள் CV-ஐ (PDF, Word .docx அல்லது தெளிவான புகைப்படம்) பதிவேற்றுங்கள். அதில் உள்ள விவரங்களை நாங்களே நிரப்பிவிடுவோம்; <b>இல்லாத விவரங்களை மட்டும்</b> ஒவ்வொன்றாகக் கேட்போம்.",
      cvBtn: "CV-ஐ பதிவேற்ற", cvBusy: "CV படிக்கப்படுகிறது…",
      manTitle: "நானே படிவத்தை நிரப்புகிறேன்", manText: "CV இல்லையா? முழு விண்ணப்பப் படிவத்தை நிரப்பி, ஆவணங்களைப் பதிவேற்றுங்கள்.",
      manBtn: "விண்ணப்பப் படிவத்தைத் திறக்க",
      switchText: "முழுப் படிவத்தை நிரப்புகிறீர்கள்.", switchBtn: "CV இருக்கிறதா? விரைவாக விண்ணப்பிக்கலாம்",
      reading: "உங்கள் CV-ஐப் படிக்கிறோம் — சுமார் 10–20 விநாடிகள் ஆகும்…",
      tooBig: "இந்தக் கோப்பு 8 MB-க்கு மேல் உள்ளது. சிறிய CV-ஐப் பதிவேற்றுங்கள்.",
      oldDoc: "உங்கள் CV இணைக்கப்பட்டது, ஆனால் பழைய Word (.doc) கோப்பைப் படிக்க முடியாது. PDF / .docx / புகைப்படமாகப் பதிவேற்றுங்கள், அல்லது {full}.",
      readFail: "இந்த CV-ஐப் படிக்க முடியவில்லை. உங்கள் CV இணைக்கப்பட்டுள்ளது — {full}, அல்லது வேறு கோப்பைப் பதிவேற்றலாம்.",
      fillYourself: "நீங்களே படிவத்தை நிரப்பலாம்",
      found: "உங்கள் CV-யிலிருந்து {n} விவரங்கள் நிரப்பப்பட்டன — சரிபார்க்கத் தொடவும்",
      foundFix: "ஏதாவது தவறா? {link}", foundFixLink: "முழுப் படிவத்தில் திருத்துங்கள்",
      foundHead: "இப்போது CV-யில் இல்லாத சில விவரங்களுக்கு மட்டும் பதில் அளியுங்கள்:",
      foundNone: "உங்கள் CV-யில் அதிக விவரங்கள் கிடைக்கவில்லை — ஒவ்வொன்றாகக் கேட்கிறோம்.",
      progress: "கேள்வி {i} / சுமார் {n}", last: "கடைசிப் படி",
      back: "‹ பின்செல்ல", next: "அடுத்து ›", skip: "தவிர்க்க", optional: "(விருப்பம்)",
      foot: "எல்லாவற்றையும் ஒரே பக்கத்தில் பார்க்க வேண்டுமா? {link} — நிரப்பிய விவரங்கள் அப்படியே இருக்கும்.", footLink: "முழுப் படிவத்தைத் திறக்க",
      prevFirst: "முதலில் முந்தைய கேள்விக்குப் பதில் அளியுங்கள்.", selected: "தேர்ந்தெடுத்தது:",
      sameYes: "ஆம், அதே முகவரி", sameNo: "இல்லை, வேறு முகவரி", otherLangs: "மற்ற மொழிகள் (விருப்பம், ஆங்கில எழுத்துகளில்)",
      errReq: "இந்தக் கேள்விக்குப் பதில் அவசியம்.", errFile: "ஒரு கோப்பைத் தேர்ந்தெடுங்கள்.",
      errBig: "இந்தக் கோப்பு 10 MB-க்கு மேல் உள்ளது.", errMobile: "சரியான 10 இலக்க மொபைல் எண்ணை உள்ளிடுங்கள்.",
      errSame: "இது உங்கள் சொந்த மொபைல் எண்ணிலிருந்து வேறாக இருக்க வேண்டும்.", errEmail: "சரியான Email ID-ஐ உள்ளிடுங்கள்.",
      errPin: "6 இலக்க PIN code-ஐ உள்ளிடுங்கள்.", errLatin: "இதை ஆங்கில எழுத்துகளில் எழுதுங்கள் (சான்றிதழ்களில் உள்ளபடி).",
      errDecl: "சமர்ப்பிக்க உறுதிமொழியை டிக் செய்யுங்கள்.", oneMore: "இன்னும் ஒரு விவரம் தேவை:",
      checkTitle: "சரிபார்த்து சமர்ப்பியுங்கள்", checkFix: "ஏதாவது மாற்ற வேண்டுமா? {link}",
      submit: "விண்ணப்பத்தைச் சமர்ப்பிக்க", submitting: "சமர்ப்பிக்கப்படுகிறது…",
      sName: "பெயர்", sMobile: "மொபைல்", sEmail: "Email", sFor: "விண்ணப்பிக்கும் பணி", sQual: "கல்வித் தகுதி",
      sExp: "அனுபவம்", sAddr: "தற்போதைய முகவரி", sDocs: "ஆவணங்கள்",
      otpTitle: "உங்கள் மொபைல் எண்ணை உறுதிசெய்யுங்கள்", otpIntro: "உங்கள் WhatsApp எண் {num}-க்கு 6 இலக்க code அனுப்புவோம்.",
      otpSend: "WhatsApp-இல் code அனுப்பு", otpSending: "அனுப்பப்படுகிறது…", otpEnter: "WhatsApp {num}-க்கு வந்த 6 இலக்க code-ஐ உள்ளிடுங்கள்",
      otpVerify: "உறுதிசெய்", otpVerifying: "சரிபார்க்கிறோம்…", otpResendIn: "{s} விநாடிகளில் மீண்டும் அனுப்பலாம்", otpResend: "code-ஐ மீண்டும் அனுப்பு",
      otpChange: "எண்ணை மாற்று", otpSkip: "code வரவில்லையா / WhatsApp இல்லையா? உறுதிசெய்யாமல் தொடரவும்",
      otpDone: "✓ மொபைல் எண் WhatsApp மூலம் உறுதிசெய்யப்பட்டது", otpOptional: "விருப்பம் — சமரா HR உங்களை எளிதில் தொடர்புகொள்ள உதவும்.",
      otpNeedMobile: "WhatsApp-இல் உறுதிசெய்ய, மேலே உங்கள் 10 இலக்க மொபைல் எண்ணை உள்ளிடுங்கள்.",
      otpErr_too_many: "அதிக முறை code கேட்கப்பட்டது. 15 நிமிடம் கழித்து முயற்சிக்கவும்.",
      otpErr_wrong_code: "இந்த code தவறு. சரிபார்த்து மீண்டும் முயற்சிக்கவும்.",
      otpErr_expired: "இந்த code காலாவதியாகிவிட்டது. புதிய code அனுப்புங்கள்.", otpErr_used: "இந்த code காலாவதியாகிவிட்டது. புதிய code அனுப்புங்கள்.",
      otpErr_not_found: "இந்த code காலாவதியாகிவிட்டது. புதிய code அனுப்புங்கள்.",
      otpErr_too_many_attempts: "பல முறை தவறாக உள்ளிடப்பட்டது. புதிய code அனுப்புங்கள்.",
      otpErr_send_failed: "இந்த WhatsApp எண்ணுக்கு code அனுப்ப முடியவில்லை. எண்ணைச் சரிபார்க்கவும், அல்லது உறுதிசெய்யாமல் தொடரவும்.",
      otpErr_bad_mobile: "சரியான 10 இலக்க மொபைல் எண்ணை உள்ளிடுங்கள்.", otpErr_bad_code: "6 இலக்க code-ஐ உள்ளிடுங்கள்.",
      otpErr_generic: "ஏதோ தவறு நடந்தது. மீண்டும் முயற்சிக்கவும்.",
      draftTitle: "உங்கள் விண்ணப்பத்தைத் தொடரவா?", draftText: "இந்தச் சாதனத்தில் {when} அன்று விண்ணப்பத்தைத் தொடங்கினீர்கள். விட்ட இடத்திலிருந்து தொடரலாம், அல்லது புதிதாகத் தொடங்கலாம்.",
      draftContinue: "தொடரவும்", draftFresh: "புதிதாகத் தொடங்கு",
      autosaveNote: "நீங்கள் நிரப்புவது இந்தச் சாதனத்தில் 7 நாட்கள் தானாகச் சேமிக்கப்படும்.",
      latinNote: "பெயர், முகவரி, கல்வி நிறுவனம் போன்ற விவரங்களை ஆங்கில எழுத்துகளில் (சான்றிதழ்களில் உள்ளபடி) எழுதுங்கள்.",
    },
  };
  const t = (key, vars) => {
    let s = (UI[lang()] && UI[lang()][key]) ?? UI.en[key] ?? key;
    if (vars) Object.keys(vars).forEach((k) => { s = s.split("{" + k + "}").join(vars[k]); });
    return s;
  };
  const linkBtn = (mode, text) => `<button type="button" class="career-link-btn" data-mode="${mode}">${esc(text)}</button>`;
  const showVal = (v) => (lang() === "ta" && OPTION_TA[v]) ? OPTION_TA[v] : v;

  /* =====================================================================
     2. Questions asked in quick-apply mode (form order). [English, Tamil]
     ===================================================================== */
  const isExp = () => el("experience_level")?.value === "Experienced";
  const notSame = () => !el("permanent_same_as_current")?.checked;
  const LATIN = "latin";
  const STEPS = [
    { name: "gender", l: ["Gender", "பாலினம்"] },
    { name: "title", l: ["Title / Salutation", "முன்னொட்டு (Mr. / Ms. / Mrs.)"] },
    { name: "name", l: ["Your full name", "உங்கள் முழுப் பெயர்"], h: ["As per your certificates, in English letters", "சான்றிதழ்களில் உள்ளபடி, ஆங்கில எழுத்துகளில்"], check: LATIN },
    { name: "father_guardian_name", l: ["Father / Mother / Guardian name", "தந்தை / தாய் / பாதுகாவலர் பெயர்"], h: ["In English letters", "ஆங்கில எழுத்துகளில்"], check: LATIN },
    { name: "dob", l: ["Date of birth", "பிறந்த தேதி"], optional: true },
    { name: "mobile", l: ["Your mobile number", "உங்கள் மொபைல் எண்"], h: ["10-digit mobile number", "10 இலக்க மொபைல் எண்"], check: "mobile" },
    { special: "verify_mobile", l: ["Confirm your mobile number", "உங்கள் மொபைல் எண்ணை உறுதிசெய்யுங்கள்"] },
    { name: "emergency_contact", l: ["Father / Mother / Guardian mobile number", "தந்தை / தாய் / பாதுகாவலர் மொபைல் எண்"], h: ["Must be different from your own number", "உங்கள் எண்ணிலிருந்து வேறாக இருக்க வேண்டும்"], check: "mobile" },
    { name: "email", l: ["Email ID", "Email ID"], check: "email" },
    { name: "blood_group", l: ["Blood group", "இரத்த வகை"], optional: true },
    { name: "department", l: ["Department you are applying for", "விண்ணப்பிக்கும் துறை"] },
    { name: "designation", l: ["Designation you are applying for", "விண்ணப்பிக்கும் பதவி"] },
    { name: "experience_level", l: ["Are you a Fresher or Experienced?", "நீங்கள் Fresher-ஆ, அனுபவம் உள்ளவரா?"] },
    { name: "qualification", l: ["Qualification", "கல்வித் தகுதி"], h: ["Example: B.Sc Nursing / GNM / ANM", "உதாரணம்: B.Sc Nursing / GNM / ANM"], check: LATIN },
    { name: "last_institution", l: ["Last institution (college / training institute)", "கடைசியாகப் படித்த கல்லூரி / பயிற்சி நிறுவனம்"], h: ["In English letters", "ஆங்கில எழுத்துகளில்"], check: LATIN },
    { name: "course_details", l: ["Course details", "படிப்பு விவரம்"], h: ["Example: B.Sc Nursing, 2026", "உதாரணம்: B.Sc Nursing, 2026"], check: LATIN },
    { name: "previous_workplace", l: ["Previous working place", "முன்பு வேலை செய்த இடம்"], h: ["In English letters", "ஆங்கில எழுத்துகளில்"], optional: true, when: isExp, check: LATIN },
    { name: "experience", l: ["Total experience", "மொத்த அனுபவம்"], h: ["Example: 4 years 6 months", "உதாரணம்: 4 years 6 months"], optional: true, when: isExp, check: LATIN },
    { name: "current_salary", l: ["Current monthly salary", "தற்போதைய மாதச் சம்பளம்"], optional: true, when: isExp },
    { name: "expected_salary", l: ["Expected monthly salary", "எதிர்பார்க்கும் மாதச் சம்பளம்"], optional: true, when: isExp },
    { name: "notice_period", l: ["Notice period", "Notice period — வேலையில் எப்போது சேர முடியும்?"], when: isExp, always: true },
    { name: "reference_type", l: ["How did you hear about Samara?", "சமரா பற்றி எப்படித் தெரிந்துகொண்டீர்கள்?"] },
    { name: "reference_name", l: ["Reference name", "பரிந்துரைத்தவர் பெயர்"], h: ["Name of the friend / relative / senior, in English letters", "நண்பர் / உறவினர் / சீனியர் பெயர், ஆங்கில எழுத்துகளில்"], check: LATIN },
    { name: "reference_contact", l: ["Reference mobile number", "பரிந்துரைத்தவர் மொபைல் எண்"], check: "mobile" },
    { name: "current_district", l: ["Current address — District (Tamil Nadu)", "தற்போதைய முகவரி — மாவட்டம் (தமிழ்நாடு)"] },
    { name: "current_taluk", l: ["Current address — Taluk", "தற்போதைய முகவரி — தாலுகா"] },
    { name: "current_village_town", l: ["Current address — Village / Town / City", "தற்போதைய முகவரி — ஊர் / நகரம்"], h: ["In English letters", "ஆங்கில எழுத்துகளில்"], check: LATIN },
    { name: "current_house_no", l: ["Current address — House / Door No.", "தற்போதைய முகவரி — வீட்டு எண் / கதவு எண்"], optional: true, check: LATIN },
    { name: "current_street_name", l: ["Current address — Street name", "தற்போதைய முகவரி — தெரு பெயர்"], h: ["In English letters", "ஆங்கில எழுத்துகளில்"], optional: true, check: LATIN },
    { name: "current_locality_area", l: ["Current address — Locality / Area", "தற்போதைய முகவரி — பகுதி"], h: ["In English letters", "ஆங்கில எழுத்துகளில்"], optional: true, check: LATIN },
    { name: "current_pincode", l: ["Current address — PIN code", "தற்போதைய முகவரி — PIN code"], check: "pin" },
    { special: "same_address", l: ["Is your permanent (native) address the same as your current address?", "உங்கள் நிரந்தர (சொந்த ஊர்) முகவரியும் தற்போதைய முகவரியும் ஒன்றா?"] },
    { name: "permanent_district", l: ["Permanent address — District", "நிரந்தர முகவரி — மாவட்டம்"], optional: true, when: notSame },
    { name: "permanent_taluk", l: ["Permanent address — Taluk", "நிரந்தர முகவரி — தாலுகா"], optional: true, when: notSame },
    { name: "permanent_village_town", l: ["Permanent address — Village / Town / City", "நிரந்தர முகவரி — ஊர் / நகரம்"], h: ["In English letters", "ஆங்கில எழுத்துகளில்"], optional: true, when: notSame, check: LATIN },
    { name: "permanent_pincode", l: ["Permanent address — PIN code", "நிரந்தர முகவரி — PIN code"], optional: true, check: "pin", when: notSame },
    { special: "languages", l: ["Languages known", "தெரிந்த மொழிகள்"], optional: true },
    { name: "driving", l: ["Can you drive?", "வாகனம் ஓட்டத் தெரியுமா?"], optional: true },
    { name: "id_card_number", l: ["ID card number", "அடையாள அட்டை எண்"], h: ["Choose the ID type, then type the number", "அட்டை வகையைத் தேர்ந்தெடுத்து, எண்ணை உள்ளிடுங்கள்"], optional: true, withType: true, check: LATIN },
    { name: "resume", l: ["Your CV / resume", "உங்கள் CV"], h: ["PDF, Word or photo (max 10 MB)", "PDF, Word அல்லது புகைப்படம் (அதிகபட்சம் 10 MB)"] },
    { name: "photo", l: ["Your photo", "உங்கள் புகைப்படம்"], h: ["Passport-style photograph (JPG / PNG, max 10 MB)", "பாஸ்போர்ட் அளவு புகைப்படம் (JPG / PNG, அதிகபட்சம் 10 MB)"] },
    { name: "identity", l: ["ID card / identity proof", "அடையாளச் சான்று (ID proof)"], h: ["Aadhaar / PAN / other ID (PDF or photo, max 10 MB)", "Aadhaar / PAN / மற்ற ID (PDF அல்லது புகைப்படம், அதிகபட்சம் 10 MB)"] },
    { name: "qualification_certificate", l: ["Qualification certificate", "கல்விச் சான்றிதழ்"], optional: true },
    { name: "experience_certificate", l: ["Experience / previous employment certificate", "அனுபவம் / முந்தைய வேலைச் சான்றிதழ்"], optional: true, when: isExp },
  ];
  const EXTRA_LABELS = { nursing_departments: ["Nursing departments worked in", "வேலை செய்த Nursing பிரிவுகள்"], languages: ["Languages known", "தெரிந்த மொழிகள்"], other_language: ["Other language", "மற்ற மொழி"], other_skills: ["Other skills", "மற்ற திறமைகள்"], current_landmark: ["Landmark", "அடையாளக் குறி"], permanent_house_no: ["Permanent address — House / Door No.", "நிரந்தர முகவரி — வீட்டு எண்"], permanent_street_name: ["Permanent address — Street name", "நிரந்தர முகவரி — தெரு பெயர்"], permanent_locality_area: ["Permanent address — Locality / Area", "நிரந்தர முகவரி — பகுதி"], permanent_landmark: ["Permanent address — Landmark", "நிரந்தர முகவரி — அடையாளக் குறி"] };
  const stepKey = (s) => s.name || s.special;
  const idx = () => (lang() === "ta" ? 1 : 0);
  const stepLabel = (s) => s.l[idx()];
  const stepHelp = (s) => (s.h ? s.h[idx()] : "");
  const labelFor = (name) => { const s = STEPS.find((x) => x.name === name); return s ? stepLabel(s) : (EXTRA_LABELS[name] ? EXTRA_LABELS[name][idx()] : name); };

  /* =====================================================================
     3. Full-form translator (display only; values pinned to English)
     ===================================================================== */
  const SKIP_UI = ".career-lang-toggle,.career-mode-chooser,.career-wizard,.career-mode-switch,.career-latin-note,script,style";
  const origText = new WeakMap();
  let translating = false;
  function pinOptionValues(root) {
    root.querySelectorAll("option").forEach((o) => {
      if (!o.hasAttribute("value")) o.setAttribute("value", o.textContent.trim());
      if (!o.dataset.en) o.dataset.en = o.textContent.trim();
    });
  }
  function translateForm() {
    translating = true;
    const ta = lang() === "ta";
    pinOptionValues(section);
    section.querySelectorAll("option").forEach((o) => {
      const want = ta ? (OPTION_TA[o.dataset.en] || o.dataset.en) : o.dataset.en;
      if (o.textContent !== want) o.textContent = want;
    });
    section.querySelectorAll("[placeholder]").forEach((f) => {
      if (f.closest(SKIP_UI)) return;
      if (!f.dataset.phEn) f.dataset.phEn = f.getAttribute("placeholder");
      const want = ta ? (PLACEHOLDER_TA[f.dataset.phEn] || f.dataset.phEn) : f.dataset.phEn;
      if (f.getAttribute("placeholder") !== want) f.setAttribute("placeholder", want);
    });
    const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const p = n.parentElement;
      if (!p || p.closest(SKIP_UI) || p.closest("option")) continue;
      if (!origText.has(n)) origText.set(n, n.nodeValue);
      const en = origText.get(n);
      const m = en.match(/^(\s*)(.*?)(\s*\*?\s*)$/s);
      const core = m ? m[2] : en.trim();
      const tr = FORM_TA[core];
      const want = ta && tr ? m[1] + tr + m[3] : en;
      if (n.nodeValue !== want) n.nodeValue = want;
    }
    // Status messages written by js/app.js
    const st = form.querySelector(".career-form-status");
    if (st && ta) {
      const txt = st.textContent.trim();
      if (STATUS_TA[txt]) st.textContent = STATUS_TA[txt];
      const okm = st.classList.contains("success") && txt.match(/^Online application submitted successfully.*?Application ID:\s*([A-Z0-9-]+)/);
      if (okm) st.innerHTML = `உங்கள் விண்ணப்பம் சமரா HR-க்கு வெற்றிகரமாகச் சமர்ப்பிக்கப்பட்டது. <strong>விண்ணப்ப எண்: ${esc(okm[1])}</strong>. பணியமர்த்தல் தொடர்பான எல்லாத் தொடர்புகளுக்கும் இந்த எண்ணைக் குறிப்பிடுங்கள்.`;
    }
    if (latinNote) latinNote.hidden = !ta;
    translating = false;
  }
  let pending = 0;
  new MutationObserver(() => {
    if (translating || pending) return;
    pending = requestAnimationFrame(() => { pending = 0; translateForm(); });
  }).observe(section, { childList: true, subtree: true });

  /* English letters only for names / addresses / institutions (both forms, both languages). */
  const LATIN_FIELDS = ["name", "father_guardian_name", "qualification", "last_institution", "course_details", "previous_workplace",
    "experience", "reference_name", "id_card_number", "other_language", "other_skills", "other_nursing_department",
    ...["village_town", "locality_area", "street_name", "house_no", "apartment_name", "flat_no", "landmark"].flatMap((k) => ["current_" + k, "permanent_" + k])];
  function checkLatin(f) {
    if (!f) return;
    f.setCustomValidity(TAMIL_LETTERS.test(f.value || "") ? t("errLatin") : "");
  }
  LATIN_FIELDS.forEach((name) => { const f = el(name); if (f) f.addEventListener("input", () => checkLatin(f)); });

  /* =====================================================================
     4. Chooser + wizard UI
     ===================================================================== */
  const chooser = document.createElement("div");
  chooser.className = "career-mode-chooser";
  const switchBar = document.createElement("div");
  switchBar.className = "career-mode-switch";
  const wizard = document.createElement("div");
  wizard.className = "career-wizard";
  wizard.innerHTML = `
    <div class="career-wiz-found"></div>
    <div class="career-wiz-card">
      <div class="career-wiz-progress"><span></span><div class="career-wiz-bar"><i></i></div></div>
      <div class="career-wiz-body"></div>
      <p class="career-wiz-error" aria-live="assertive"></p>
      <div class="career-wiz-actions">
        <button type="button" class="btn btn-secondary career-wiz-back"></button>
        <span class="career-wiz-spacer"></span>
        <button type="button" class="career-link-btn career-wiz-skip"></button>
        <button type="button" class="btn btn-primary career-wiz-next"></button>
      </div>
    </div>
    <p class="career-wiz-foot"></p>`;
  const latinNote = document.createElement("p");
  latinNote.className = "career-latin-note";
  latinNote.hidden = true;
  // v2.6.14: English | தமிழ் switch right above the application (all three views). It works the
  // site's own language bar, so the whole page and the remembered choice stay in step.
  const langToggle = document.createElement("div");
  langToggle.className = "career-lang-toggle";
  langToggle.innerHTML = `<span class="career-lang-label">Language / மொழி</span>
    <div class="samara-language-switch" role="group" aria-label="Choose language">
      <button type="button" data-samara-language="en">English</button>
      <button type="button" data-samara-language="ta">தமிழ்</button>
    </div>`;
  langToggle.addEventListener("click", (e) => {
    const b = e.target.closest("[data-samara-language]");
    if (!b) return;
    e.preventDefault();
    const want = b.dataset.samaraLanguage;
    const siteBtn = document.querySelector(`#samara-language-bar [data-samara-language="${want}"]`);
    if (siteBtn) siteBtn.click();
    else {
      try { localStorage.setItem("samara_website_language", want); } catch (_) {}
      document.documentElement.lang = want === "ta" ? "ta" : "en-IN";
    }
  });
  form.insertBefore(wizard, form.firstElementChild);
  form.insertBefore(switchBar, form.firstElementChild);
  form.insertBefore(chooser, form.firstElementChild);
  form.insertBefore(langToggle, form.firstElementChild);

  /* ---------- How to fill this form (EN / TA), collapsible, just above the form ---------- */
  const HOWTO = {
    en: { title: "How to fill this form — 7 easy steps", ready: "Keep ready: your CV (if you have one), a passport-size photo, an ID proof (Aadhaar / PAN / Voter ID / Driving Licence) and certificates (optional).",
      steps: [
        "Choose the language above: <b>English</b> or <b>தமிழ்</b>.",
        "<b>Step 1 — verify your mobile number:</b> enter your WhatsApp number and the 6-digit code sent to your <b>WhatsApp</b>. The application opens after this. (No WhatsApp? Call Samara HR on 73391 21616.)",
        "Choose how to apply. <b>Quick apply with my CV</b>: tap <b>Upload my CV</b> — your details fill in automatically in about 10–20 seconds; then answer only the missing questions, one at a time (optional ones can be skipped). Or <b>Fill the form myself</b>: tap <b>Open the application form</b> and fill every section.",
        "Type names, addresses and institution names in <b>English letters</b>, as in your certificates.",
        "Upload your <b>photo</b> and <b>ID proof</b> when asked.",
        "Check your details, tick the <b>declaration</b> and tap <b>Submit application</b>.",
        "Note down the <b>Application ID</b> shown after submitting. Samara HR will contact you on the mobile number you gave.",
      ], foot: "Interrupted? Your progress is saved on this phone / computer for 7 days — open this page again and tap Continue." },
    ta: { title: "இந்தப் படிவத்தை நிரப்புவது எப்படி — 7 எளிய படிகள்", ready: "தயாராக வைத்திருங்கள்: உங்கள் CV (இருந்தால்), பாஸ்போர்ட் அளவு புகைப்படம், அடையாளச் சான்று (Aadhaar / PAN / வாக்காளர் அட்டை / Driving Licence), சான்றிதழ்கள் (விருப்பம்).",
      steps: [
        "மேலே மொழியைத் தேர்ந்தெடுங்கள்: <b>English</b> அல்லது <b>தமிழ்</b>.",
        "<b>படி 1 — மொபைல் எண்ணை உறுதிசெய்யுங்கள்:</b> உங்கள் WhatsApp எண்ணையும், <b>WhatsApp</b>-க்கு வரும் 6 இலக்க code-ஐயும் உள்ளிடுங்கள். அதன் பிறகுதான் விண்ணப்பம் திறக்கும். (WhatsApp இல்லையா? சமரா HR: 73391 21616.)",
        "எப்படி விண்ணப்பிப்பது என்று தேர்ந்தெடுங்கள். <b>என் CV மூலம் விரைவாக விண்ணப்பிக்க</b>: <b>CV-ஐ பதிவேற்ற</b> என்பதைத் தொடுங்கள் — சுமார் 10–20 விநாடிகளில் உங்கள் விவரங்கள் தானாக நிரப்பப்படும்; பிறகு விடுபட்ட கேள்விகளுக்கு மட்டும் ஒவ்வொன்றாகப் பதில் அளியுங்கள் (விருப்பக் கேள்விகளைத் தவிர்க்கலாம்). அல்லது <b>நானே படிவத்தை நிரப்புகிறேன்</b>: <b>விண்ணப்பப் படிவத்தைத் திறக்க</b> என்பதைத் தொட்டு எல்லாப் பகுதிகளையும் நிரப்புங்கள்.",
        "பெயர், முகவரி, கல்வி நிறுவனப் பெயர்களை <b>ஆங்கில எழுத்துகளில்</b>, சான்றிதழ்களில் உள்ளபடி எழுதுங்கள்.",
        "கேட்கும்போது உங்கள் <b>புகைப்படம்</b> மற்றும் <b>அடையாளச் சான்றைப்</b> பதிவேற்றுங்கள்.",
        "விவரங்களைச் சரிபார்த்து, <b>உறுதிமொழியை</b> டிக் செய்து, <b>விண்ணப்பத்தைச் சமர்ப்பிக்க</b> என்பதைத் தொடுங்கள்.",
        "சமர்ப்பித்த பிறகு வரும் <b>விண்ணப்ப எண்ணை (Application ID)</b> குறித்து வைத்துக்கொள்ளுங்கள். நீங்கள் கொடுத்த மொபைல் எண்ணில் சமரா HR உங்களைத் தொடர்புகொள்ளும்.",
      ], foot: "இடையில் நின்றுவிட்டதா? நிரப்பியவை இந்த ஃபோன் / கணினியில் 7 நாட்கள் சேமிக்கப்படும் — இந்தப் பக்கத்தை மீண்டும் திறந்து தொடரவும் என்பதைத் தொடுங்கள்." },
  };
  const howto = document.createElement("div"); // always shown in full (Admin, 18-12-2026)
  howto.className = "career-howto";
  langToggle.after(howto);
  function renderHowto() {
    const H = HOWTO[lang()] || HOWTO.en;
    howto.innerHTML = `<div class="career-howto-title">📋 ${esc(H.title)}</div><div class="career-howto-body"><p class="career-howto-ready">${esc(H.ready)}</p>
      <ol>${H.steps.map((x) => `<li>${x}</li>`).join("")}</ol>${H.foot ? `<p class="career-howto-foot">${esc(H.foot)}</p>` : ""}</div>`;
  }
  form.querySelector(".career-form-section")?.before(latinNote);

  // Chooser markup is rebuilt on language change; the file input is created once and moved in.
  const cvInput = document.createElement("input");
  cvInput.type = "file"; cvInput.hidden = true;
  cvInput.accept = ".pdf,.docx,.doc,.jpg,.jpeg,.png,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*";
  let busy = false, lastStatus = null;
  function renderChooser() {
    chooser.innerHTML = `
      <div class="career-mode-title"><strong>${esc(t("chooseTitle"))}</strong><span>${esc(t("chooseSub"))}</span></div>
      <div class="career-mode-grid">
        <div class="career-mode-card career-mode-cv">
          <span class="career-mode-icon" aria-hidden="true">⚡</span>
          <h3>${esc(t("cvTitle"))}</h3>
          <p>${t("cvText")}</p>
          <div class="career-mode-actions"><label class="btn btn-primary career-mode-btn"><span>${esc(busy ? t("cvBusy") : t("cvBtn"))}</span></label>
          ${IS_TOUCH && !busy ? `<button type="button" class="btn btn-secondary career-mode-btn career-cv-scan">${esc(tc("scanCv"))}</button>` : ""}</div>
        </div>
        <div class="career-mode-card career-mode-manual">
          <span class="career-mode-icon" aria-hidden="true">📝</span>
          <h3>${esc(t("manTitle"))}</h3>
          <p>${esc(t("manText"))}</p>
          <button type="button" class="btn btn-primary career-mode-btn" data-mode="full">${esc(t("manBtn"))}</button>
        </div>
      </div>
      <p class="career-cv-status" aria-live="polite"></p>
      <p class="career-autosave-note">💾 ${esc(t("autosaveNote"))}</p>`;
    chooser.querySelector(".career-mode-cv label").prepend(cvInput);
    chooser.querySelector(".career-cv-scan")?.addEventListener("click", () => openScanner("cv", (file) => handleCvFile(file)));
    chooser.classList.toggle("busy", busy);
    switchBar.innerHTML = `<span>${esc(t("switchText"))}</span> ${linkBtn("choose", t("switchBtn"))}`;
    latinNote.textContent = UI.ta.latinNote;
    renderStatus();
  }
  function say(key, kind = "", vars) { lastStatus = key ? { key, kind, vars } : null; renderStatus(); }
  function renderStatus() {
    const p = chooser.querySelector(".career-cv-status");
    if (!p) return;
    if (!lastStatus) { p.innerHTML = ""; p.className = "career-cv-status"; return; }
    const vars = Object.assign({ full: linkBtn("full", t("fillYourself")) }, lastStatus.vars || {});
    p.innerHTML = t(lastStatus.key, vars);
    p.className = "career-cv-status " + lastStatus.kind;
  }

  function setMode(mode) {
    // v2.6.16: nothing of the application opens until the mobile number is verified (gate set up in 4b-ii).
    if (gateOn && mode !== "gate" && !gateOk()) { gatePending = mode; mode = "gate"; }
    form.classList.remove("career-mode-is-gate", "career-mode-is-choose", "career-mode-is-cv", "career-mode-is-full");
    form.classList.add("career-mode-is-" + mode);
    if (gateOn) renderGate();
    if (stepsOn && mode === "full") stepsEnter();
    if (mode === "full") form.querySelectorAll(".reveal").forEach((n) => n.classList.add("visible"));
    if (typeof scheduleSave === "function") scheduleSave();
  }
  setMode("choose");
  form.addEventListener("click", (e) => {
    const b = e.target.closest("[data-mode]");
    if (!b) return;
    e.preventDefault();
    setMode(b.dataset.mode);
    if (b.dataset.mode === "full") (latinNote.hidden ? form.querySelector(".career-form-section") : latinNote)?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (b.dataset.mode === "choose") chooser.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  /* ---------- Filling the form from the CV ---------- */
  let found = [];   // [{ name, value }]
  function note(field, name, value) {
    if (!field) return;
    field.classList.add("career-cv-filled");
    const clear = () => field.classList.remove("career-cv-filled");
    field.addEventListener("input", clear, { once: true });
    field.addEventListener("change", clear, { once: true });
    if (value !== undefined) found.push({ name, value });
  }
  const isEmpty = (f) => !!f && !String(f.value || "").trim();
  function fire(f) { f.dispatchEvent(new Event("input", { bubbles: true })); f.dispatchEvent(new Event("change", { bubbles: true })); }
  function setText(name, value) {
    const f = el(name);
    if (!value || !f || f.disabled || !isEmpty(f)) return;
    f.value = value; fire(f);
    note(f, name, name === "dob" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split("-").reverse().join("-") : value);
  }
  function optionMatch(select, value) {
    if (!select || !value) return "";
    pinOptionValues(select);
    const v = String(value).trim().toLowerCase();
    const opts = [...select.options].map((o) => o.value).filter(Boolean);
    return opts.find((o) => o.toLowerCase() === v) ||
      opts.find((o) => o.toLowerCase().replace(/[^a-z]/g, "") === v.replace(/[^a-z]/g, "")) || "";
  }
  function setSelect(name, value) {
    const f = el(name);
    if (!f || !value || !isEmpty(f)) return false;
    const m = optionMatch(f, value);
    if (!m) return false;
    f.disabled = false; f.value = m; fire(f); note(f, name, m);
    return true;
  }
  function fillAddress(prefix, a) {
    if (!a) return;
    const state = String(a.state || "").toLowerCase();
    const inTN = !state || state.includes("tamil");
    if (inTN && a.district) {
      const d = String(a.district).replace(/\s*district\s*$/i, "").trim();
      if (setSelect(`${prefix}_district`, d)) {
        const tSel = el(`${prefix}_taluk`);
        if (tSel) pinOptionValues(tSel);
        const taluks = tSel ? [...tSel.options].map((o) => o.value).filter(Boolean) : [];
        const tk0 = String(a.taluk || "").toLowerCase().replace(/\s*taluk\s*$/, "").trim();
        const city = String(a.village_town || a.locality_area || "").toLowerCase();
        const tk = taluks.find((x) => x.toLowerCase() === tk0) || taluks.find((x) => tk0 && x.toLowerCase().startsWith(tk0)) ||
          taluks.find((x) => city && x.toLowerCase() === city);
        if (tSel && tk) { tSel.value = tk; fire(tSel); note(tSel, `${prefix}_taluk`, tk); }
      }
    }
    for (const k of ["house_no", "street_name", "locality_area", "village_town", "landmark", "pincode"]) {
      if (!inTN && k === "village_town") continue;
      setText(`${prefix}_${k}`, a[k]);
    }
    if (typeof syncCareerAddress === "function") syncCareerAddress(form, prefix);
  }
  const languages = () => { try { return JSON.parse(form.dataset.languages || "[]"); } catch (_) { return []; } };
  let permanentFromCv = false;
  function fill(d) {
    if (d.gender) setSelect("gender", d.gender);
    if (d.salutation) setSelect("title", d.salutation);
    setText("name", d.name);
    setText("father_guardian_name", d.father_guardian_name);
    setText("dob", d.dob);
    setSelect("blood_group", d.blood_group);
    setText("mobile", d.mobile);
    setText("email", d.email);
    if (d.department && setSelect("department", d.department) && d.designation) setSelect("designation", d.designation);
    setText("qualification", d.qualification);
    setSelect("experience_level", d.experience_level);
    if (el("experience_level").value === "Fresher") { setText("last_institution", d.last_institution); setText("course_details", d.course_details); }
    if (isExp()) {
      setText("previous_workplace", d.previous_workplace);
      setText("experience", d.total_experience);
      if (el("department").value === "Nursing" && Array.isArray(d.nursing_departments)) {
        const ticked = [];
        d.nursing_departments.forEach((v) => {
          const box = [...form.querySelectorAll('input[name="nursing_departments"]')].find((b) => b.value === v);
          if (box && !box.checked && !box.disabled) { box.checked = true; box.dispatchEvent(new Event("change", { bubbles: true })); note(box.closest("label")); ticked.push(v); }
        });
        if (ticked.length) found.push({ name: "nursing_departments", value: ticked.join(", ") });
      }
    }
    fillAddress("current", d.address);
    const p = d.permanent_address || {};
    if (Object.values(p).some(Boolean) && notSame()) { fillAddress("permanent", p); permanentFromCv = true; }
    if (Array.isArray(d.languages) && d.languages.length && typeof addCareerLanguage === "function" && !languages().length) {
      const others = [];
      d.languages.forEach((l) => FORM_LANGS.includes(l) ? addCareerLanguage(l) : others.push(l));
      if (others.length) { addCareerLanguage("Others"); const o = el("other_language"); if (o) o.value = others.join(", "); }
      note(document.querySelector("#career-selected-languages"));
      found.push({ name: "languages", value: d.languages.join(", ") });
    }
    setText("other_skills", d.other_skills);
    if (d.driving) setSelect("driving", d.driving);
  }
  function attachResume(file) {
    const resume = el("resume");
    if (!resume) return false;
    try {
      const dt = new DataTransfer(); dt.items.add(file);
      resume.files = dt.files; resume.dispatchEvent(new Event("change", { bubbles: true }));
      note(resume.closest(".career-upload-card"));
      return true;
    } catch (_) { return false; }
  }
  cvInput.addEventListener("change", () => {
    const file = cvInput.files && cvInput.files[0];
    cvInput.value = "";
    if (file) handleCvFile(file);
  });
  async function handleCvFile(file) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { say("tooBig", "error"); return; }
    attachResume(file);
    if (/\.doc$/i.test(file.name)) { say("oldDoc", "warn"); return; }
    busy = true; renderChooser(); say("reading");
    try {
      const fd = new FormData(); fd.append("file", file, file.name);
      const r = await fetch(ENDPOINT, { method: "POST", headers: cfg.supabasePublishableKey ? { apikey: cfg.supabasePublishableKey } : {}, body: fd });
      const j = await r.json().catch(() => ({}));
      if (!j.ok) throw new Error(j.error || "read failed");
      found = []; permanentFromCv = false;
      fill(j.data || {});
      busy = false; renderChooser(); say(null);
      startWizard();
    } catch (e) {
      console.warn("CV auto-fill:", e);
      busy = false; renderChooser(); say("readFail", "error");
    }
  }

  /* ---------- One-question-at-a-time wizard ---------- */
  let path = [], pos = -1, answeredSame = false, answeredLangs = false, extraMsg = "";
  const body = wizard.querySelector(".career-wiz-body");
  const errBox = wizard.querySelector(".career-wiz-error");
  const btnBack = wizard.querySelector(".career-wiz-back");
  const btnSkip = wizard.querySelector(".career-wiz-skip");
  const btnNext = wizard.querySelector(".career-wiz-next");
  let errKey = "";
  const setErr = (key) => { errKey = key || ""; errBox.textContent = key ? t(key) : ""; };

  function visible(f) {
    if (!f) return false;
    const lab = f.closest("label");
    if (lab && (lab.hidden || lab.style.display === "none")) return false;
    return !f.closest("[hidden]");
  }
  function needs(s) {
    if (s.when && !s.when()) return false;
    if (s.special === "verify_mobile") return !otp.skipped && /^[6-9]\d{9}$/.test(mobile10()) && !verifiedFor(mobile10());
    if (s.special === "same_address") return !answeredSame && !permanentFromCv && notSame();
    if (s.special === "languages") return !answeredLangs && !languages().length;
    const f = el(s.name);
    if (!f || !visible(f)) return false;
    if (f.type === "file") return !(f.files && f.files.length);
    if (f.disabled && f.tagName !== "SELECT") return false;
    if (s.always) return true;
    return isEmpty(f);
  }
  const nextNeeded = () => STEPS.find((s) => !path.includes(stepKey(s)) && needs(s));
  const remainingCount = () => STEPS.filter((s) => !path.includes(stepKey(s)) && needs(s)).length;

  function startWizard() {
    path = []; pos = -1; answeredSame = false; answeredLangs = false;
    renderWizardChrome();
    setMode("cv");
    goNext();
    wizard.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function renderWizardChrome() {
    const box = wizard.querySelector(".career-wiz-found");
    const wasOpen = !!box.querySelector("details[open]");
    if (!found.length) box.innerHTML = `<div class="career-wiz-found-head">${esc(t("foundNone"))}</div>`;
    else box.innerHTML = `<details${wasOpen ? " open" : ""}><summary><span class="career-wiz-tick">✓</span> <b>${esc(t("found", { n: found.length }))}</b></summary>
      <dl>${found.map((x) => `<div><dt>${esc(labelFor(x.name))}</dt><dd>${esc(showVal(x.value))}</dd></div>`).join("")}</dl>
      <p class="career-wiz-small">${t("foundFix", { link: linkBtn("full", t("foundFixLink")) })}</p></details>
      <div class="career-wiz-found-head">${esc(t("foundHead"))}</div>`;
    btnBack.textContent = t("back"); btnSkip.textContent = t("skip");
    wizard.querySelector(".career-wiz-foot").innerHTML = t("foot", { link: linkBtn("full", t("footLink")) });
  }
  function goNext() {
    setErr("");
    if (pos < path.length - 1) { pos++; return render(); }
    const s = nextNeeded();
    if (!s) { path.push("__final"); pos = path.length - 1; return render(); }
    path.push(stepKey(s)); pos = path.length - 1; render();
  }
  function goBack() { if (pos > 0) { setErr(""); pos--; render(); } }

  function render(keep) {
    const key = path[pos];
    const fin = key === "__final";
    const total = fin ? path.length : path.length + remainingCount();
    wizard.querySelector(".career-wiz-progress span").textContent = fin ? t("last") : t("progress", { i: pos + 1, n: total });
    wizard.querySelector(".career-wiz-bar i").style.width = fin ? "100%" : Math.round((pos / Math.max(total, 1)) * 100) + "%";
    btnBack.style.visibility = pos > 0 ? "visible" : "hidden";
    if (typeof scheduleSave === "function") scheduleSave();
    if (fin) return renderFinal(keep);
    const s = STEPS.find((x) => stepKey(x) === key);
    btnSkip.hidden = !s.optional;
    btnNext.hidden = false; btnNext.disabled = false;
    btnNext.textContent = t("next");
    const help = stepHelp(s);
    body.innerHTML = `<label class="career-wiz-q"><span>${esc(stepLabel(s))}${s.optional ? ` <small>${esc(t("optional"))}</small>` : ""}</span>${help ? `<small>${esc(help)}</small>` : ""}</label><div class="career-wiz-input"></div>`;
    const holder = body.querySelector(".career-wiz-input");
    if (s.special === "verify_mobile") {
      btnSkip.hidden = true;
      btnNext.hidden = !verifiedFor(mobile10());
      otpWidget(holder, { wizard: true, keepCode: keep?.value });
      return;
    }
    if (s.special === "same_address") {
      holder.innerHTML = `<div class="career-wiz-choices"><button type="button" class="btn btn-secondary" data-same="yes">${esc(t("sameYes"))}</button><button type="button" class="btn btn-secondary" data-same="no">${esc(t("sameNo"))}</button></div>`;
      holder.querySelectorAll("[data-same]").forEach((b) => b.addEventListener("click", () => {
        const cb = el("permanent_same_as_current");
        if (cb) { cb.checked = b.dataset.same === "yes"; cb.dispatchEvent(new Event("change", { bubbles: true })); }
        answeredSame = true; goNext();
      }));
      btnNext.hidden = true; return;
    }
    if (s.special === "languages") {
      const cur = keep?.langs || languages();
      holder.innerHTML = `<div class="career-wiz-checks">${FORM_LANGS.map((l) => `<label><input type="checkbox" value="${l}" ${cur.includes(l) ? "checked" : ""}> ${esc(showVal(l))}</label>`).join("")}</div>
        <input class="career-wiz-field" placeholder="${esc(t("otherLangs"))}" value="${esc(keep?.value ?? el("other_language")?.value ?? "")}">`;
      return;
    }
    const real = el(s.name);
    let proxy;
    if (real.tagName === "SELECT") {
      if (real.disabled && real.options.length <= 1) { holder.innerHTML = `<p class="career-wiz-small">${esc(t("prevFirst"))}</p>`; return; }
      translateForm();
      proxy = document.createElement("select");
      proxy.innerHTML = real.innerHTML;
      proxy.value = keep?.value ?? real.value;
    } else if (real.type === "file") {
      holder.appendChild(mediaPicker(real, () => { setErr(""); render(); }));
      return;
    } else {
      proxy = document.createElement(real.tagName === "TEXTAREA" ? "textarea" : "input");
      if (real.tagName !== "TEXTAREA") proxy.type = real.type || "text";
      if (real.inputMode) proxy.inputMode = real.inputMode;
      if (real.placeholder) proxy.placeholder = real.placeholder;
      if (real.maxLength > 0) proxy.maxLength = real.maxLength;
      proxy.value = keep?.value ?? real.value;
    }
    proxy.className = "career-wiz-field";
    holder.appendChild(proxy);
    if (s.withType && el("id_card_type")) {
      const sel = document.createElement("select");
      sel.className = "career-wiz-field career-wiz-idtype";
      sel.innerHTML = el("id_card_type").innerHTML; sel.value = keep?.idType ?? el("id_card_type").value;
      holder.prepend(sel);
    }
    if (!keep) setTimeout(() => { if (proxy.type !== "file") proxy.focus({ preventScroll: true }); }, 50);
    proxy.addEventListener("keydown", (e) => { if (e.key === "Enter" && proxy.tagName !== "TEXTAREA") { e.preventDefault(); btnNext.click(); } });
  }

  function validate(s, value, file) {
    const real = el(s.name);
    if (real?.type === "file") {
      if (!file && !(real.files && real.files.length) && !s.optional) return "errFile";
      if (file && file.size > MAX_FILE) return "errBig";
      return "";
    }
    if (!value && !s.optional) return "errReq";
    if (!value) return "";
    if (s.check === "mobile" && !/^[6-9]\d{9}$/.test(value.replace(/\D/g, "").slice(-10))) return "errMobile";
    if (s.name === "emergency_contact" && value.replace(/\D/g, "").slice(-10) === String(el("mobile")?.value || "").replace(/\D/g, "").slice(-10)) return "errSame";
    if (s.check === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "errEmail";
    if (s.check === "pin" && !/^\d{6}$/.test(value)) return "errPin";
    if (s.check === LATIN && TAMIL_LETTERS.test(value)) return "errLatin";
    return "";
  }
  function saveCurrent(skip) {
    const s = STEPS.find((x) => stepKey(x) === path[pos]);
    if (!s) return true;
    if (s.special === "languages") {
      if (skip) { answeredLangs = true; return true; }
      const boxes = [...body.querySelectorAll('input[type="checkbox"]:checked')].map((b) => b.value);
      const other = body.querySelector("input.career-wiz-field")?.value.trim();
      if (other && TAMIL_LETTERS.test(other)) { setErr("errLatin"); return false; }
      form.dataset.languages = "[]";
      boxes.forEach((l) => addCareerLanguage(l));
      if (other) addCareerLanguage("Others");
      if (typeof renderCareerLanguages === "function") renderCareerLanguages();
      if (other && el("other_language")) el("other_language").value = other;
      answeredLangs = true; return true;
    }
    if (skip) return true;
    const proxy = body.querySelector(".career-wiz-field:not(.career-wiz-idtype)");
    const real = el(s.name);
    if (real && real.type === "file") {
      const err = validate(s, "", null);
      if (err) { setErr(err); return false; }
      return true;
    }
    if (!proxy || !real) return true;
    if (real.type === "file") {
      const file = proxy.files && proxy.files[0];
      const err = validate(s, "", file);
      if (err) { setErr(err); return false; }
      if (file) { const dt = new DataTransfer(); dt.items.add(file); real.files = dt.files; real.dispatchEvent(new Event("change", { bubbles: true })); }
      return true;
    }
    let value = String(proxy.value || "").trim();
    if (s.check === "mobile" && value) value = value.replace(/\D/g, "").slice(-10);
    const err = validate(s, value, null);
    if (err) { setErr(err); proxy.focus(); return false; }
    const idType = body.querySelector(".career-wiz-idtype");
    if (idType && el("id_card_type")) { el("id_card_type").value = idType.value; fire(el("id_card_type")); }
    if (real.value !== value) { real.disabled = false; real.value = value; fire(real); }
    checkLatin(real);
    return true;
  }
  btnNext.addEventListener("click", () => { if (path[pos] === "__final") return submitNow(); if (saveCurrent(false)) goNext(); });
  btnSkip.addEventListener("click", () => { saveCurrent(true); goNext(); });
  btnBack.addEventListener("click", goBack);

  function summaryRows() {
    const rows = [];
    const add = (label, v) => { if (String(v || "").trim()) rows.push(`<div><dt>${esc(label)}</dt><dd>${esc(v)}</dd></div>`); };
    add(t("sName"), [el("title")?.value, el("name")?.value].filter(Boolean).join(" "));
    add(t("sMobile"), el("mobile")?.value); add(t("sEmail"), el("email")?.value);
    add(t("sFor"), [showVal(el("designation")?.value), showVal(el("department")?.value)].filter(Boolean).join(" — "));
    add(t("sQual"), el("qualification")?.value);
    add(t("sExp"), el("experience_level")?.value === "Fresher" ? showVal("Fresher") : [el("experience")?.value, el("previous_workplace")?.value].filter(Boolean).join(", ") || showVal(el("experience_level")?.value));
    if (typeof syncCareerAddress === "function") syncCareerAddress(form, "current");
    add(t("sAddr"), el("current_address")?.value);
    add(t("sDocs"), ["resume", "photo", "identity", "qualification_certificate", "experience_certificate"].map((n) => el(n)?.files?.[0]?.name).filter(Boolean).join(", "));
    return rows.join("");
  }
  function renderFinal(keep) {
    btnSkip.hidden = true; btnNext.hidden = false; btnNext.disabled = false;
    btnNext.textContent = t("submit");
    translateForm();
    const decl = el("declaration");
    const ticked = keep?.decl ?? decl?.checked;
    body.innerHTML = `<div class="career-wiz-q"><span>${esc(t("checkTitle"))}</span></div>
      <dl class="career-wiz-summary">${summaryRows()}</dl>
      <p class="career-wiz-small">${t("checkFix", { link: linkBtn("full", t("footLink")) })}</p>
      <label class="career-declaration career-wiz-decl"><input type="checkbox" ${ticked ? "checked" : ""}>
      <span>${esc(decl?.closest("label")?.querySelector("span")?.textContent || "")}</span></label>`;
  }
  function submitNow() {
    const tick = body.querySelector(".career-wiz-decl input");
    if (!tick?.checked) { setErr("errDecl"); return; }
    const decl = el("declaration");
    if (decl) { decl.checked = true; decl.dispatchEvent(new Event("change", { bubbles: true })); }
    if (el("permanent_same_as_current")?.checked && typeof copyCareerCurrentToPermanent === "function") copyCareerCurrentToPermanent(form);
    LATIN_FIELDS.forEach((n) => checkLatin(el(n)));
    // Anything still invalid (a mandatory field nobody answered)? Ask it as one more question.
    const bad = [...form.querySelectorAll(":invalid")].find((f) => f.name && f.name !== "declaration" && visible(f));
    if (bad) {
      const s = STEPS.find((x) => x.name === bad.name);
      if (s) { path.splice(pos, 0, s.name); render(); setErr("oneMore"); return; }
      setMode("full"); bad.focus(); bad.reportValidity?.(); return;
    }
    setErr("");
    btnNext.disabled = true; btnNext.textContent = t("submitting");
    form.requestSubmit ? form.requestSubmit() : form.querySelector('button[type="submit"]')?.click();
  }

  // Mirror the main form's submit status into the wizard and finish when it succeeds.
  const mainStatus = form.querySelector(".career-form-status");
  if (mainStatus) new MutationObserver(() => {
    if (!form.classList.contains("career-mode-is-cv")) return;
    if (mainStatus.classList.contains("success")) {
      body.innerHTML = `<div class="career-wiz-done">✓ ${mainStatus.innerHTML}</div>`;
      setErr(""); btnNext.hidden = true; btnSkip.hidden = true; btnBack.style.visibility = "hidden";
      wizard.querySelector(".career-wiz-found").innerHTML = "";
      path = ["__done"]; pos = 0;
    } else if (mainStatus.classList.contains("error")) {
      errBox.textContent = mainStatus.textContent;
      btnNext.disabled = false; btnNext.textContent = t("submit");
    } else if (mainStatus.textContent) {
      errBox.textContent = ""; btnNext.textContent = mainStatus.textContent.slice(0, 60);
    }
  }).observe(mainStatus, { childList: true, characterData: true, subtree: true, attributes: true });

  form.addEventListener("reset", () => {
    setTimeout(() => {
      form.querySelectorAll(".career-cv-filled").forEach((n) => n.classList.remove("career-cv-filled"));
      btnNext.disabled = false;
      if (!form.classList.contains("career-mode-is-cv")) setMode("choose");
      clearDraft();
      otpReset();
      renderInlineOtp();
      if (gateOn) { lockMobile(false); renderGate(); }
      if (stepsOn) { fullStep = 0; renderSteps(); }
    }, 0);
  });


  /* =====================================================================
     4b. WhatsApp OTP check of the mobile number (both ways of applying)
     ===================================================================== */
  const OTP_ENDPOINT = (cfg.supabaseUrl || "https://askalabwtlrnoodinayq.supabase.co") + "/functions/v1/career-mobile-otp";
  const otp = { mobile: "", challengeId: "", token: "", verified: false, skipped: false, sentAt: 0, busy: "", errKey: "" };
  const mobile10 = () => String(el("mobile")?.value || "").replace(/\D/g, "").slice(-10);
  const verifiedFor = (m) => otp.verified && !!m && otp.mobile === m;
  const prettyNum = (m) => "+91 " + m.slice(0, 5) + " " + m.slice(5);
  function otpReset() { Object.assign(otp, { mobile: "", challengeId: "", token: "", verified: false, skipped: false, sentAt: 0, busy: "", errKey: "" }); }
  async function otpApi(action, data) {
    const r = await fetch(OTP_ENDPOINT, { method: "POST", headers: Object.assign({ "Content-Type": "application/json" }, cfg.supabasePublishableKey ? { apikey: cfg.supabasePublishableKey } : {}), body: JSON.stringify(Object.assign({ action }, data)) });
    return r.json().catch(() => ({ ok: false, error: "generic" }));
  }
  const otpHosts = new Set();
  function rerenderOtp() { otpHosts.forEach((h) => { if (h.isConnected) otpWidget(h, h._otpOpts || {}); else otpHosts.delete(h); }); }
  async function otpSend() {
    const m = mobile10();
    if (!/^[6-9]\d{9}$/.test(m)) { otp.errKey = "otpErr_bad_mobile"; return rerenderOtp(); }
    otp.busy = "send"; otp.errKey = ""; rerenderOtp();
    try {
      const j = await otpApi("send_otp", { mobile: m });
      if (j.ok) Object.assign(otp, { mobile: m, challengeId: j.challenge_id, sentAt: Date.now(), verified: false, token: "" });
      else otp.errKey = "otpErr_" + (UI.en["otpErr_" + j.error] ? j.error : "generic");
    } catch (_) { otp.errKey = "otpErr_generic"; }
    otp.busy = ""; rerenderOtp(); scheduleSave();
    setTimeout(() => document.querySelector(".career-otp-code")?.focus({ preventScroll: true }), 60);
  }
  async function otpVerify(code, onDone) {
    code = String(code || "").replace(/\D/g, "");
    if (code.length !== 6) { otp.errKey = "otpErr_bad_code"; return rerenderOtp(); }
    otp.busy = "verify"; otp.errKey = ""; rerenderOtp();
    try {
      const j = await otpApi("verify_otp", { mobile: otp.mobile, challenge_id: otp.challengeId, code });
      if (j.ok) { otp.verified = true; otp.token = j.verification_token; otp.skipped = false; }
      else otp.errKey = "otpErr_" + (UI.en["otpErr_" + j.error] ? j.error : "generic");
    } catch (_) { otp.errKey = "otpErr_generic"; }
    otp.busy = ""; rerenderOtp(); scheduleSave();
    if (otp.verified && onDone) setTimeout(onDone, 700);
    if (otp.verified && gateOn) setTimeout(gateVerified, 600);
  }
  let otpTimer = 0;
  function otpWidget(host, opts) {
    host._otpOpts = opts; otpHosts.add(host);
    // v2.6.17: a redraw keeps the code being typed and the cursor (it used to wipe them every second during the countdown).
    const prevCode = host.querySelector(".career-otp-code");
    const keepVal = opts.keepCode || (prevCode ? prevCode.value : "");
    const hadFocus = !!prevCode && document.activeElement === prevCode;
    const m = mobile10();
    const valid = /^[6-9]\d{9}$/.test(m);
    const sent = otp.challengeId && otp.mobile === m;
    const wait = Math.max(0, 30 - Math.floor((Date.now() - otp.sentAt) / 1000));
    let html;
    if (!valid) html = `<p class="career-wiz-small">${esc(t("otpNeedMobile"))}</p>`;
    else if (verifiedFor(m)) html = `<p class="career-otp-done">${esc(t("otpDone"))} <span>${esc(prettyNum(m))}</span></p>`;
    else if (!sent) html = `<p class="career-otp-intro">${esc(t("otpIntro", { num: prettyNum(m) }))}</p>
      <div class="career-otp-row"><button type="button" class="btn btn-primary career-otp-send" ${otp.busy ? "disabled" : ""}>${esc(otp.busy === "send" ? t("otpSending") : t("otpSend"))}</button></div>`;
    else html = `<p class="career-otp-intro">${esc(t("otpEnter", { num: prettyNum(m) }))}</p>
      <div class="career-otp-row"><input class="career-wiz-field career-otp-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" value="${esc(keepVal)}">
      <button type="button" class="btn btn-primary career-otp-verify" ${otp.busy ? "disabled" : ""}>${esc(otp.busy === "verify" ? t("otpVerifying") : t("otpVerify"))}</button></div>
      <p class="career-wiz-small">${wait > 0 ? `<span class="career-otp-wait">${esc(t("otpResendIn", { s: wait }))}</span>` : `<button type="button" class="career-link-btn career-otp-resend">${esc(t("otpResend"))}</button>`}</p>`;
    const err = otp.errKey ? `<p class="career-wiz-error">${esc(t(otp.errKey))}</p>` : "";
    const skip = valid && !verifiedFor(m) && opts.wizard ? `<p class="career-wiz-small"><button type="button" class="career-link-btn career-otp-skip">${esc(t("otpSkip"))}</button></p>` : "";
    const optional = !opts.wizard && !opts.gate && valid && !verifiedFor(m) ? `<p class="career-wiz-small">${esc(t("otpOptional"))}</p>` : "";
    host.innerHTML = (opts.wizard || opts.gate ? "" : `<strong class="career-otp-title">${esc(t("otpTitle"))}</strong>`) + html + err + optional + skip;
    const onDone = opts.wizard ? () => { if (path[pos] === "verify_mobile") goNext(); } : null;
    host.querySelector(".career-otp-send")?.addEventListener("click", otpSend);
    host.querySelector(".career-otp-resend")?.addEventListener("click", otpSend);
    const codeIn = host.querySelector(".career-otp-code");
    host.querySelector(".career-otp-verify")?.addEventListener("click", () => otpVerify(codeIn?.value, onDone));
    codeIn?.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); otpVerify(codeIn.value, onDone); } });
    codeIn?.addEventListener("input", () => { if (codeIn.value.replace(/\D/g, "").length === 6) otpVerify(codeIn.value, onDone); });
    host.querySelector(".career-otp-skip")?.addEventListener("click", () => { otp.skipped = true; otp.errKey = ""; scheduleSave(); goNext(); });
    if (opts.wizard && verifiedFor(m)) btnNext.hidden = false;
    if (hadFocus && codeIn) { codeIn.focus(); try { codeIn.setSelectionRange(codeIn.value.length, codeIn.value.length); } catch (_) {} }
    // Countdown: only the "Resend in … s" text changes each second; the box is redrawn once, when Resend appears.
    clearInterval(otpTimer);
    if (sent && wait > 0) otpTimer = setInterval(() => {
      const w = Math.max(0, 30 - Math.floor((Date.now() - otp.sentAt) / 1000));
      if (w <= 0) { clearInterval(otpTimer); rerenderOtp(); return; }
      document.querySelectorAll(".career-otp-wait").forEach((n) => { n.textContent = t("otpResendIn", { s: w }); });
    }, 1000);
  }
  // Full form: the same check under the contact details.
  const inlineOtp = document.createElement("div");
  inlineOtp.className = "career-otp-inline";
  el("email")?.closest("label")?.after(inlineOtp);
  function renderInlineOtp() { otpWidget(inlineOtp, { wizard: false }); }

  /* ---------- 4b-ii. v2.6.16: Step 1 of every application = verify the mobile number (compulsory) ---------- */
  const GATE_TXT = {
    en: { title: "Step 1 — Verify your mobile number", intro: "Enter your 10-digit WhatsApp mobile number. We'll send a 6-digit code on WhatsApp. The application opens after the number is verified.",
      label: "Mobile number (WhatsApp)", ph: "10-digit mobile number",
      noWa: "No WhatsApp on this number, or the code doesn't come? Please call Samara HR on <a href=\"tel:+917339121616\">73391 21616</a> to apply.",
      done: "Mobile number verified", change: "Change number", next: "Now choose how you'd like to apply ↓", proceed: "Proceed with your Application", draftFirst: "You have a saved application on this device — tap Continue or Start fresh in the box above." },
    ta: { title: "படி 1 — உங்கள் மொபைல் எண்ணை உறுதிசெய்யுங்கள்", intro: "உங்கள் 10 இலக்க WhatsApp மொபைல் எண்ணை உள்ளிடுங்கள். WhatsApp-இல் 6 இலக்க code அனுப்புவோம். எண் உறுதியான பிறகுதான் விண்ணப்பம் திறக்கும்.",
      label: "மொபைல் எண் (WhatsApp)", ph: "10 இலக்க மொபைல் எண்",
      noWa: "இந்த எண்ணில் WhatsApp இல்லையா, அல்லது code வரவில்லையா? விண்ணப்பிக்க சமரா HR-ஐ <a href=\"tel:+917339121616\">73391 21616</a> என்ற எண்ணில் அழையுங்கள்.",
      done: "மொபைல் எண் உறுதிசெய்யப்பட்டது", change: "எண்ணை மாற்று", next: "இப்போது எப்படி விண்ணப்பிப்பது என்று தேர்ந்தெடுங்கள் ↓", proceed: "உங்கள் விண்ணப்பத்தைத் தொடருங்கள்", draftFirst: "இந்தச் சாதனத்தில் சேமித்த விண்ணப்பம் உள்ளது — மேலே உள்ள பெட்டியில் தொடரவும் அல்லது புதிதாகத் தொடங்கவும் என்பதைத் தொடுங்கள்." },
  };
  const tg = (k) => (GATE_TXT[lang()] || GATE_TXT.en)[k] ?? GATE_TXT.en[k];
  var gateOn = false, gatePending = "choose";
  function gateOk() { return verifiedFor(mobile10()); }
  const gate = document.createElement("div");
  gate.className = "career-gate";
  chooser.before(gate);
  function lockMobile(on) {
    const m = el("mobile");
    if (!m) return;
    m.readOnly = !!on;
    m.classList.toggle("career-mobile-locked", !!on);
    m.title = on ? tg("done") : "";
  }
  function renderGate() {
    if (!gateOn) return;
    const ok = gateOk();
    lockMobile(ok);
    gate.classList.toggle("career-gate-ok", ok);
    if (ok) {
      gate.innerHTML = `<p class="career-gate-done">✓ ${esc(tg("done"))}: <b>${esc(prettyNum(mobile10()))}</b>
        <button type="button" class="career-link-btn career-gate-change">${esc(tg("change"))}</button></p>
        <div><button type="button" class="btn btn-primary career-gate-proceed">${esc(tg("proceed"))} →</button></div>
        ${form.classList.contains("career-draft-pending") ? `<p class="career-wiz-small career-gate-draftnote">${esc(tg("draftFirst"))}</p>` : ""}`;
      gate.querySelector(".career-gate-change").addEventListener("click", gateChange);
      gate.querySelector(".career-gate-proceed").addEventListener("click", gateProceed);
      return;
    }
    const cur = gate.querySelector(".career-gate-mobile");
    const typed = cur ? cur.value : (mobile10() || "");
    gate.innerHTML = `<div class="career-gate-head"><span class="career-gate-step">1</span><div><strong>${esc(tg("title"))}</strong><p>${esc(tg("intro"))}</p></div></div>
      <label class="career-gate-label">${esc(tg("label"))}
        <input class="career-wiz-field career-gate-mobile" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="10" placeholder="${esc(tg("ph"))}" value="${esc(typed)}"></label>
      <div class="career-gate-otp"></div>
      <p class="career-wiz-small career-gate-nowa">${tg("noWa")}</p>`;
    const inp = gate.querySelector(".career-gate-mobile");
    inp.addEventListener("input", () => {
      const d = inp.value.replace(/\D/g, "").slice(0, 10);
      if (inp.value !== d) inp.value = d;
      const m = el("mobile");
      if (m && m.value !== d) { m.value = d; m.dispatchEvent(new Event("input", { bubbles: true })); m.dispatchEvent(new Event("change", { bubbles: true })); }
      otpWidget(gate.querySelector(".career-gate-otp"), { gate: true });
    });
    otpWidget(gate.querySelector(".career-gate-otp"), { gate: true });
  }
  function gateVerified() {
    if (!gateOk()) return;
    const want = gatePending && gatePending !== "gate" ? gatePending : "choose";
    setMode(want);
    (want === "choose" ? chooser : gate).scrollIntoView({ behavior: "smooth", block: "start" });
  }
  // v2.6.18: "Proceed with your Application" under the verified bar — takes the applicant to where they are in the application.
  function gateProceed() {
    // A saved draft is waiting ("Continue your application?") — the application stays hidden until it is answered.
    if (form.classList.contains("career-draft-pending") && typeof banner !== "undefined" && !banner.hidden) {
      banner.scrollIntoView({ behavior: "smooth", block: "center" });
      banner.classList.remove("career-draft-attn"); void banner.offsetWidth; banner.classList.add("career-draft-attn");
      return;
    }
    if (form.classList.contains("career-mode-is-gate")) setMode(gatePending && gatePending !== "gate" ? gatePending : "choose");
    const target = form.classList.contains("career-mode-is-cv") ? wizard
      : form.classList.contains("career-mode-is-full") ? (latinNote.hidden ? form.querySelector(".career-form-section") : latinNote)
      : chooser;
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function gateChange() {
    otpReset(); lockMobile(false);
    gatePending = "choose";
    setMode("gate");
    renderInlineOtp();
    setTimeout(() => gate.querySelector(".career-gate-mobile")?.focus(), 50);
  }
  gateOn = true;
  setMode(["cv", "full", "choose"].find((m) => form.classList.contains("career-mode-is-" + m)) || "choose");

  /* ---------- 4b-iii. v2.6.19: "Fill the form myself" step by step — one part (section) at a time ---------- */
  const STEP_TXT = {
    en: { next: "Next →", fill: "Please fill all the required (*) details in this part to go to the next part." },
    ta: { next: "அடுத்து →", fill: "அடுத்த பகுதிக்குச் செல்ல, இந்தப் பகுதியில் உள்ள கட்டாய (*) விவரங்களை நிரப்புங்கள்." },
  };
  const ts = (k) => (STEP_TXT[lang()] || STEP_TXT.en)[k] ?? STEP_TXT.en[k];
  var stepsOn = false, fullStep = 0;
  const sections = [...form.querySelectorAll(":scope > .career-form-section")];
  function sectionFields(sec) { return [...sec.querySelectorAll("input,select,textarea")].filter((f) => f.name && f.willValidate && visible(f)); }
  function sectionOk(sec, report) {
    for (const f of sectionFields(sec)) {
      if (!f.checkValidity()) { if (report) { f.focus(); f.reportValidity(); } return false; }
    }
    if (sec === sections[0] && typeof validateCareerIdentity === "function" && !validateCareerIdentity(form, !!report)) return false;
    return true;
  }
  function renderSteps() {
    if (!stepsOn) return;
    const last = sections.length - 1;
    sections.forEach((sec, i) => {
      sec.classList.toggle("career-step-hidden", i > fullStep);
      sec.classList.toggle("career-step-done", i < fullStep);
      if (i === last) return;
      let bar = sec.querySelector(":scope > .career-step-next");
      if (!bar) { bar = document.createElement("div"); bar.className = "career-step-next"; sec.appendChild(bar); }
      bar.hidden = i < fullStep;
      bar.innerHTML = `<p class="career-wiz-error career-step-msg" aria-live="assertive"></p>
        <button type="button" class="btn btn-primary career-step-btn">${esc(ts("next"))}</button>`;
      bar.querySelector(".career-step-btn").addEventListener("click", () => stepNext(i));
    });
    form.classList.toggle("career-steps-open", fullStep >= last);
  }
  function stepNext(i) {
    const sec = sections[i], msg = sec.querySelector(".career-step-msg");
    if (!sectionOk(sec, true)) { if (msg) msg.textContent = ts("fill"); return; }
    if (msg) msg.textContent = "";
    fullStep = Math.max(fullStep, i + 1);
    renderSteps();
    if (typeof scheduleSave === "function") scheduleSave();
    sections[i + 1]?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  // Parts already complete (e.g. filled from the CV, or a resumed draft) open by themselves, up to the first unfinished one.
  function autoStep() { let k = 0; while (k < sections.length - 1 && sectionOk(sections[k], false)) k++; return k; }
  function stepsEnter() { fullStep = Math.max(fullStep, autoStep()); renderSteps(); }
  stepsOn = sections.length > 1;
  if (stepsOn && form.classList.contains("career-mode-is-full")) stepsEnter();
  el("mobile")?.addEventListener("input", () => {
    const m = mobile10();
    if (otp.mobile && otp.mobile !== m) { otp.verified = false; otp.token = ""; otp.challengeId = ""; }
    otp.errKey = ""; otp.skipped = false;
    renderInlineOtp();
  });
  // After the application is saved: attach the verification to it (HR then sees "✓ WhatsApp verified").
  if (mainStatus) new MutationObserver(() => {
    if (!mainStatus.classList.contains("success") || !otp.token || mainStatus.dataset.otpMarked) return;
    mainStatus.dataset.otpMarked = "1";
    let last = {};
    try { last = JSON.parse(localStorage.getItem("samara_last_career_application") || "{}"); } catch (_) {}
    const m = String(last.mobile || "").replace(/\D/g, "").slice(-10);
    if (last.application_id && otp.verified && otp.mobile === m) {
      const token = otp.token;
      otpApi("mark_application", { application_id: last.application_id, mobile: m, verification_token: token }).catch(() => {});
    }
  }).observe(mainStatus, { childList: true, subtree: true, attributes: true });
  form.addEventListener("submit", () => { if (mainStatus) delete mainStatus.dataset.otpMarked; }, true);

  /* =====================================================================
     4c. Auto-save & resume on this device (7 days). Typed fields + wizard position in localStorage,
         uploaded files in IndexedDB. Nothing leaves the device until the applicant submits.
     ===================================================================== */
  const DRAFT_KEY = "samara_career_draft_v1";
  const DRAFT_DAYS = 7;
  const SKIP_SAVE = new Set(["declaration", "current_address", "permanent_address", "language_selector"]);
  var draftReady = false, draftPending = null, saveTimer = 0; // var: setMode() may call scheduleSave() before this line runs
  const idb = () => new Promise((res, rej) => {
    try {
      const r = indexedDB.open("samara-career-draft", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("files");
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  });
  async function idbDo(mode, fn) {
    const db = await idb();
    return new Promise((res, rej) => { const tx = db.transaction("files", mode); const out = fn(tx.objectStore("files")); tx.oncomplete = () => res(out && out.result); tx.onerror = () => rej(tx.error); });
  }
  const saveFile = (name, file) => idbDo("readwrite", (st) => file ? st.put(file, name) : st.delete(name)).catch(() => {});
  async function loadFiles() {
    try {
      const db = await idb();
      return await new Promise((res) => {
        const out = {}; const tx = db.transaction("files", "readonly"); const st = tx.objectStore("files");
        const cur = st.openCursor();
        cur.onsuccess = () => { const c = cur.result; if (c) { out[c.key] = c.value; c.continue(); } };
        tx.oncomplete = () => res(out); tx.onerror = () => res({});
      });
    } catch (_) { return {}; }
  }
  function collect() {
    const values = {};
    [...form.elements].forEach((f) => {
      if (!f.name || SKIP_SAVE.has(f.name) || f.type === "file" || f.closest(".career-wizard,.career-mode-chooser,.career-lang-toggle,.career-otp-inline")) return;
      if (f.type === "checkbox") { (values[f.name] = values[f.name] || []); if (f.checked) values[f.name].push(f.value); return; }
      if (f.type === "radio") { if (f.checked) values[f.name] = f.value; return; }
      values[f.name] = f.value;
    });
    const mode = ["cv", "full", "choose"].find((m) => form.classList.contains("career-mode-is-" + m)) || "choose";
    return {
      v: 1, savedAt: Date.now(), lang: lang(), values, languages: languages(), mode,
      wizard: { path, pos, answeredSame, answeredLangs, permanentFromCv, found },
      otp: { mobile: otp.mobile, challengeId: otp.challengeId, token: otp.token, verified: otp.verified, skipped: otp.skipped, sentAt: otp.sentAt },
      fullStep,
    };
  }
  function meaningful(d) {
    if (!d) return false;
    if (d.mode && d.mode !== "choose") return true;
    const defaults = { id_card_type: "Aadhaar", current_state: "Tamil Nadu", permanent_state: "Tamil Nadu", notice_period: "Immediate" };
    return Object.entries(d.values || {}).some(([k, v]) => Array.isArray(v) ? v.length : (String(v || "").trim() && defaults[k] !== v));
  }
  function saveNow() {
    if (!draftReady) return;
    const d = collect();
    try {
      if (meaningful(d) || (d.wizard.path || []).length) localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch (_) {}
  }
  function scheduleSave() { if (!draftReady) return; clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 500); }
  function clearDraft() {
    try { localStorage.removeItem(DRAFT_KEY); } catch (_) {}
    idbDo("readwrite", (st) => st.clear()).catch(() => {});
  }
  // Submitted successfully → forget the draft and stop saving (until a new application is started).
  if (mainStatus) new MutationObserver(() => {
    if (!mainStatus.classList.contains("success")) return;
    clearTimeout(saveTimer); draftReady = false; clearDraft();
  }).observe(mainStatus, { attributes: true, attributeFilter: ["class"] });
  const restartDraft = () => { if (!draftPending && !draftReady) { draftReady = true; } };
  form.addEventListener("click", (e) => { if (e.target.closest("[data-mode]")) restartDraft(); }, true);
  cvInput.addEventListener("change", restartDraft, true);
  form.addEventListener("input", scheduleSave);
  form.addEventListener("change", (e) => {
    const f = e.target;
    if (draftReady && f && f.type === "file" && f.name && form.elements[f.name] === f) saveFile(f.name, f.files && f.files[0]);
    scheduleSave();
  });
  window.addEventListener("pagehide", saveNow);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveNow(); });

  const banner = document.createElement("div");
  banner.className = "career-draft-banner";
  banner.hidden = true;
  langToggle.after(banner);
  function renderDraftBanner() {
    if (!draftPending) { banner.hidden = true; form.classList.remove("career-draft-pending"); if (gateOn) renderGate(); return; }
    const when = new Date(draftPending.savedAt).toLocaleString(lang() === "ta" ? "ta-IN" : "en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
    banner.innerHTML = `<strong>${esc(t("draftTitle"))}</strong><p>${esc(t("draftText", { when }))}</p>
      <div class="career-otp-row"><button type="button" class="btn btn-primary career-draft-continue">${esc(t("draftContinue"))}</button>
      <button type="button" class="btn btn-secondary career-draft-fresh">${esc(t("draftFresh"))}</button></div>`;
    banner.hidden = false; form.classList.add("career-draft-pending"); if (gateOn) renderGate();
    banner.querySelector(".career-draft-continue").addEventListener("click", () => restoreDraft(draftPending));
    banner.querySelector(".career-draft-fresh").addEventListener("click", () => { draftPending = null; clearDraft(); draftReady = true; renderDraftBanner(); });
  }
  function setField(f, v) {
    if (!f || f.disabled && f.tagName !== "SELECT") return false;
    if (f.tagName === "SELECT") { pinOptionValues(f); if (![...f.options].some((o) => o.value === v)) return false; f.disabled = false; }
    if (f.value === v) return true;
    f.value = v; fire(f); return true;
  }
  async function restoreDraft(d) {
    draftPending = null; renderDraftBanner();
    const vals = d.values || {};
    if (typeof addCareerLanguage === "function" && (d.languages || []).length) { form.dataset.languages = "[]"; d.languages.forEach((l) => addCareerLanguage(l)); }
    // A few passes so dependent lists fill first (gender → title, department → designation, district → taluk …).
    for (let pass = 0; pass < 3; pass++) {
      Object.entries(vals).forEach(([name, v]) => {
        const list = form.querySelectorAll(`[name="${CSS && CSS.escape ? CSS.escape(name) : name}"]`);
        if (Array.isArray(v)) list.forEach((b) => { if (b.type === "checkbox" && !b.disabled && b.checked !== v.includes(b.value)) { b.checked = v.includes(b.value); b.dispatchEvent(new Event("change", { bubbles: true })); } });
        else if (list.length === 1) setField(list[0], v);
      });
      if (typeof syncCareerAddress === "function") { syncCareerAddress(form, "current"); syncCareerAddress(form, "permanent"); }
    }
    if (vals.other_language && el("other_language")) el("other_language").value = vals.other_language;
    const files = await loadFiles();
    Object.entries(files).forEach(([name, file]) => {
      const f = el(name);
      if (!f || f.type !== "file" || !(file instanceof Blob)) return;
      try { const dt = new DataTransfer(); dt.items.add(file instanceof File ? file : new File([file], name)); f.files = dt.files; f.dispatchEvent(new Event("change", { bubbles: true })); } catch (_) {}
    });
    Object.assign(otp, d.otp || {}, { busy: "", errKey: "" });
    if (otp.mobile && otp.mobile !== mobile10()) { otp.verified = false; otp.token = ""; otp.challengeId = ""; }
    fullStep = d.fullStep || 0;
    const w = d.wizard || {};
    path = w.path || []; pos = typeof w.pos === "number" ? w.pos : -1;
    answeredSame = !!w.answeredSame; answeredLangs = !!w.answeredLangs; permanentFromCv = !!w.permanentFromCv; found = w.found || [];
    draftReady = true;
    translateForm(); renderInlineOtp();
    if (d.mode === "cv" && path.length && path[pos] && path[pos] !== "__done") { renderWizardChrome(); setMode("cv"); render(); wizard.scrollIntoView({ behavior: "smooth", block: "start" }); }
    else if (d.mode === "full") { setMode("full"); form.querySelector(".career-form-section")?.scrollIntoView({ behavior: "smooth", block: "start" }); }
    else setMode("choose");
    saveNow();
  }
  (function initDraft() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); } catch (_) {}
    if (d && Date.now() - (d.savedAt || 0) > DRAFT_DAYS * 864e5) { clearDraft(); d = null; }
    if (d && meaningful(d)) { draftPending = d; renderDraftBanner(); }
    else draftReady = true;
  })();

  /* =====================================================================
     4d. Phone-friendly documents: selfie, scan with camera (several pages → one PDF), auto-shrink photos.
     ===================================================================== */
  const IS_TOUCH = (() => { try { return matchMedia("(pointer: coarse)").matches || "ontouchstart" in window; } catch (_) { return false; } })();
  const CAM_TXT = {
    en: { takeSelfie: "📷 Take selfie", gallery: "🖼️ Choose photo", scanCam: "📷 Scan with camera", chooseFile: "📁 Choose file",
      scanTitle: "Scan document", scanHint: "Take a clear photo of each page — flat, in good light, all four corners visible.",
      addPageFirst: "📷 Take photo of page 1", addPage: "📷 Add next page", usePages: "✓ Done — use {n} page(s)", cancel: "Cancel",
      removePage: "Remove", preparing: "Preparing…", scanCv: "📷 Scan my CV with camera", pagesN: "{n} page(s) scanned", change: "Change",
      selfieTip: "Face the camera, plain background, good light." },
    ta: { takeSelfie: "📷 செல்ஃபி எடுக்க", gallery: "🖼️ புகைப்படம் தேர்வு", scanCam: "📷 கேமராவில் ஸ்கேன் செய்ய", chooseFile: "📁 கோப்பைத் தேர்ந்தெடுக்க",
      scanTitle: "ஆவணத்தை ஸ்கேன் செய்யுங்கள்", scanHint: "ஒவ்வொரு பக்கத்தையும் தெளிவாகப் புகைப்படம் எடுங்கள் — தட்டையாக, நல்ல வெளிச்சத்தில், நான்கு மூலைகளும் தெரியும்படி.",
      addPageFirst: "📷 பக்கம் 1-ஐப் புகைப்படம் எடுக்க", addPage: "📷 அடுத்த பக்கம்", usePages: "✓ முடிந்தது — {n} பக்கம் பயன்படுத்து", cancel: "ரத்து",
      removePage: "நீக்கு", preparing: "தயாராகிறது…", scanCv: "📷 கேமராவில் CV-ஐ ஸ்கேன் செய்ய", pagesN: "{n} பக்கம் ஸ்கேன் செய்யப்பட்டது", change: "மாற்று",
      selfieTip: "கேமராவைப் பார்த்து, வெற்றுப் பின்னணியில், நல்ல வெளிச்சத்தில்." },
  };
  function tc(key, vars) {
    let x = (CAM_TXT[lang()] || CAM_TXT.en)[key] ?? CAM_TXT.en[key] ?? key;
    if (vars) Object.keys(vars).forEach((k) => { x = x.split("{" + k + "}").join(vars[k]); });
    return x;
  }
  const isPhotoField = (input) => input && input.name === "photo";

  // Shrink a camera photo (keeps EXIF orientation) → JPEG. Documents get a little extra contrast.
  async function shrinkImage(file, maxSide, quality, docMode) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch (_) {
      bmp = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(file); });
    }
    const w0 = bmp.width, h0 = bmp.height, k = Math.min(1, maxSide / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
    if (docMode && "filter" in ctx) ctx.filter = "contrast(1.18) brightness(1.06)";
    ctx.drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise((res) => c.toBlob(res, "image/jpeg", quality));
    return { blob, w, h };
  }
  // Tiny PDF writer: one JPEG per A4 page (no library needed).
  async function jpegsToPdf(pages) {
    const enc = new TextEncoder(); const parts = []; const offs = []; let len = 0;
    const put = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
    const obj = (n, body) => { offs[n] = len; put(`${n} 0 obj\n`); body(); put("\nendobj\n"); };
    put("%PDF-1.4\n"); put(new Uint8Array([37, 226, 227, 207, 211, 10]));
    const n = pages.length, kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
    obj(1, () => put("<< /Type /Catalog /Pages 2 0 R >>"));
    obj(2, () => put(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`));
    for (let i = 0; i < n; i++) {
      const p = pages[i], pg = 3 + i * 3, ct = pg + 1, im = pg + 2;
      const W = 595, H = 842, sc = Math.min((W - 24) / p.w, (H - 24) / p.h);
      const dw = (p.w * sc).toFixed(2), dh = (p.h * sc).toFixed(2), x = ((W - p.w * sc) / 2).toFixed(2), y = ((H - p.h * sc) / 2).toFixed(2);
      const bytes = new Uint8Array(await p.blob.arrayBuffer());
      const content = `q ${dw} 0 0 ${dh} ${x} ${y} cm /Im0 Do Q`;
      obj(pg, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${ct} 0 R >>`));
      obj(ct, () => { put(`<< /Length ${content.length} >>\nstream\n`); put(content); put("\nendstream"); });
      obj(im, () => { put(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>\nstream\n`); put(bytes); put("\nendstream"); });
    }
    const total = 3 + n * 3, xref = len;
    put(`xref\n0 ${total}\n0000000000 65535 f \n`);
    for (let i = 1; i < total; i++) put(String(offs[i]).padStart(10, "0") + " 00000 n \n");
    put(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: "application/pdf" });
  }
  function putFile(input, file) {
    try { const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files; input.dispatchEvent(new Event("change", { bubbles: true })); return true; }
    catch (_) { return false; }
  }
  // One hidden camera input per facing mode, created once.
  function cameraInput(facing) {
    const i = document.createElement("input");
    i.type = "file"; i.accept = "image/*"; i.setAttribute("capture", facing); i.hidden = true;
    document.body.appendChild(i);
    return i;
  }
  const camBack = cameraInput("environment"), camFront = cameraInput("user");
  function pickWith(inp) {
    return new Promise((res) => {
      const done = () => { inp.removeEventListener("change", done); const f = inp.files && inp.files[0]; inp.value = ""; res(f || null); };
      inp.addEventListener("change", done);
      inp.click();
    });
  }
  async function takeSelfie(input, after) {
    const f = await pickWith(camFront);
    if (!f) return;
    const { blob } = await shrinkImage(f, 1200, 0.85, false);
    putFile(input, new File([blob], "selfie-photo.jpg", { type: "image/jpeg" }));
    after && after();
  }

  // Bottom sheet: take one or more pages → one PDF (or a single JPEG for one page).
  const sheet = document.createElement("div");
  sheet.className = "career-scan-sheet"; sheet.hidden = true;
  document.body.appendChild(sheet);
  let scanPages = [], scanDone = null, scanName = "document";
  function renderSheet(busyMsg) {
    sheet.innerHTML = `<div class="career-scan-panel" role="dialog" aria-modal="true">
      <strong>${esc(tc("scanTitle"))}</strong><p>${esc(tc("scanHint"))}</p>
      <div class="career-scan-thumbs">${scanPages.map((p, i) => `<figure><img src="${p.url}" alt=""><figcaption>${i + 1}</figcaption><button type="button" data-rm="${i}" aria-label="${esc(tc("removePage"))}">✕</button></figure>`).join("")}</div>
      ${busyMsg ? `<p class="career-scan-busy">${esc(busyMsg)}</p>` : `<div class="career-scan-actions">
        <button type="button" class="btn btn-primary career-scan-add">${esc(scanPages.length ? tc("addPage") : tc("addPageFirst"))}</button>
        ${scanPages.length ? `<button type="button" class="btn btn-primary career-scan-use">${esc(tc("usePages", { n: scanPages.length }))}</button>` : ""}
        <button type="button" class="btn btn-secondary career-scan-cancel">${esc(tc("cancel"))}</button></div>`}
    </div>`;
    sheet.querySelector(".career-scan-add")?.addEventListener("click", addScanPage);
    sheet.querySelector(".career-scan-use")?.addEventListener("click", finishScan);
    sheet.querySelector(".career-scan-cancel")?.addEventListener("click", closeScanner);
    sheet.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => { const i = +b.dataset.rm; URL.revokeObjectURL(scanPages[i].url); scanPages.splice(i, 1); renderSheet(); }));
  }
  function openScanner(name, onDone) {
    scanPages = []; scanDone = onDone; scanName = name || "document";
    sheet.hidden = false; document.documentElement.classList.add("career-scan-open");
    renderSheet();
    addScanPage();
  }
  function closeScanner() {
    scanPages.forEach((p) => URL.revokeObjectURL(p.url)); scanPages = [];
    sheet.hidden = true; document.documentElement.classList.remove("career-scan-open");
  }
  async function addScanPage() {
    const f = await pickWith(camBack);
    if (!f) { if (!scanPages.length) closeScanner(); return; }
    renderSheet(tc("preparing"));
    try {
      const pg = await shrinkImage(f, 1800, 0.8, true);
      pg.url = URL.createObjectURL(pg.blob);
      scanPages.push(pg);
    } catch (e) { console.warn("scan page", e); }
    renderSheet();
  }
  async function finishScan() {
    if (!scanPages.length) return;
    renderSheet(tc("preparing"));
    const stamp = new Date().toISOString().slice(0, 10);
    let file;
    if (scanPages.length === 1) file = new File([scanPages[0].blob], `${scanName}-scan-${stamp}.jpg`, { type: "image/jpeg" });
    else file = new File([await jpegsToPdf(scanPages)], `${scanName}-scan-${stamp}.pdf`, { type: "application/pdf" });
    const cb = scanDone; closeScanner();
    cb && cb(file);
  }

  // Buttons on each upload card (full form) and in the quick-apply document questions.
  function mediaButtons(input, after) {
    const box = document.createElement("div");
    box.className = "career-media-actions";
    const photo = isPhotoField(input);
    const draw = () => {
      box.innerHTML = (IS_TOUCH ? `<button type="button" class="btn btn-primary" data-act="cam">${esc(photo ? tc("takeSelfie") : tc("scanCam"))}</button>` : "")
        + `<button type="button" class="btn btn-secondary" data-act="file">${esc(photo ? tc("gallery") : tc("chooseFile"))}</button>`;
    };
    draw(); box._redraw = draw;
    box.addEventListener("click", (e) => {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      if (b.dataset.act === "file") { input.click(); return; }
      if (photo) takeSelfie(input, after);
      else openScanner(input.name.replace(/_/g, "-"), (file) => { putFile(input, file); after && after(); });
    });
    return box;
  }
  function filePreview(input) {
    const f = input.files && input.files[0];
    if (!f) return "";
    if (/^image\//.test(f.type)) return `<img class="career-file-thumb" src="${URL.createObjectURL(f)}" alt="">`;
    return `<span class="career-file-thumb career-file-doc">📄</span>`;
  }
  function mediaPicker(input, after) {
    const wrap = document.createElement("div");
    wrap.className = "career-wiz-media";
    const f = input.files && input.files[0];
    wrap.innerHTML = f ? `<div class="career-wiz-picked">${filePreview(input)}<span>${esc(t("selected"))} ${esc(f.name)}</span></div>` : "";
    if (isPhotoField(input) && IS_TOUCH) wrap.insertAdjacentHTML("beforeend", `<p class="career-wiz-small">${esc(tc("selfieTip"))}</p>`);
    wrap.appendChild(mediaButtons(input, after));
    const onPick = () => { input.removeEventListener("change", onPick); if (wrap.isConnected) after && after(); };
    input.addEventListener("change", onPick);
    return wrap;
  }
  const cardButtons = [];
  form.querySelectorAll(".career-upload-card").forEach((card) => {
    const input = card.querySelector('input[type="file"]');
    if (!input) return;
    const btns = mediaButtons(input, null);
    card.appendChild(btns); cardButtons.push(btns);
    const prev = document.createElement("span"); prev.className = "career-card-preview"; card.appendChild(prev);
    input.addEventListener("change", () => { prev.innerHTML = filePreview(input); });
  });
  function renderCameraTexts() { cardButtons.forEach((b) => b._redraw && b._redraw()); }

  // Phone keyboards: number pad for mobile numbers / PIN; name / email hints for autofill.
  ["mobile", "emergency_contact", "reference_contact"].forEach((n) => { const f = el(n); if (f) { f.type = "tel"; f.inputMode = "numeric"; f.autocomplete = n === "mobile" ? "tel-national" : "off"; } });
  ["current_pincode", "permanent_pincode", "current_salary", "expected_salary"].forEach((n) => { const f = el(n); if (f) f.inputMode = "numeric"; });
  if (el("current_pincode")) el("current_pincode").autocomplete = "postal-code";

  /* =====================================================================
     5. Language switching (English | தமிழ் bar in js/app.js sets <html lang>)
     ===================================================================== */
  let lastLang = null;
  function applyLanguage() {
    const now = lang();
    if (now === lastLang) return;
    lastLang = now;
    langToggle.querySelectorAll("[data-samara-language]").forEach((b) => {
      const on = b.dataset.samaraLanguage === now;
      b.classList.toggle("active", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    translateForm();
    renderChooser();
    if (typeof renderCameraTexts === "function") renderCameraTexts();
    renderHowto();
    renderInlineOtp();
    if (typeof renderGate === "function") renderGate();
    if (typeof renderSteps === "function") renderSteps();
    renderDraftBanner();
    if (form.classList.contains("career-mode-is-cv") && path.length && path[pos] !== "__done") {
      // Re-draw the current question in the new language, keeping what was typed / chosen.
      const proxy = body.querySelector(".career-wiz-field:not(.career-wiz-idtype)");
      const keep = {
        value: proxy && proxy.type !== "file" ? proxy.value : undefined,
        files: proxy && proxy.type === "file" && proxy.files?.length ? proxy.files : undefined,
        idType: body.querySelector(".career-wiz-idtype")?.value,
        langs: body.querySelector(".career-wiz-checks") ? [...body.querySelectorAll('.career-wiz-checks input:checked')].map((b) => b.value) : undefined,
        decl: body.querySelector(".career-wiz-decl input")?.checked,
      };
      renderWizardChrome();
      render(keep);
      if (errKey) setErr(errKey);
    }
    LATIN_FIELDS.forEach((n) => { const f = el(n); if (f && f.validationMessage) checkLatin(f); });
  }
  new MutationObserver(applyLanguage).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  applyLanguage();
})();
