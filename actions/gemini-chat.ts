"use server";

import { ai } from "@/lib/gemini";
import { dbFallback } from "@/lib/db-fallback";

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface GeminiChatRequest {
  messages: ChatMessage[];
  language: string;
  context?: {
    weather?: string;
    plantHealth?: string;
  };
}

interface GeminiChatResponse {
  success: boolean;
  data?: {
    content: string;
    model: string;
  };
  error?: string;
}

// Multilingual query classification patterns for intelligent routing
const QUERY_PATTERNS = {
  dateTime: [
    /what is today|what is the date|current date|today's date|what day|which date/i,
    /today|tomorrow|yesterday|this week|this month|this year/i,
    /time|date|day|month|year/i,
    /आज की तारीख|आज क्या तारीख|आज का दिन|तारीख क्या|कौन सा दिन/i,
    /आज|कल|परसों|इस सप्ताह|इस महीने|इस साल/i,
    /समय|तारीख|दिन|महीना|साल/i,
    /இன்றைய தேதி|என்ன தேதி|எந்த நாள்|இன்று/i,
    /நேரம்|தேதி|நாள்|மாதம்|வருடம்/i,
    /ಇಂದಿನ ದಿನಾಂಕ|ಇಂದು ಯಾವ ದಿನ|ಇಂದು/i,
    /ಸಮಯ|ದಿನಾಂಕ|ದಿನ|ತಿಂಗಳು|ವರ್ಷ/i,
    /आजची तारीख|आज कोणता दिवस|आज/i,
    /वेळ|तारीख|दिवस|महिना|वर्ष/i,
  ],
  factual: [
    /what is|tell me about|explain|define|information|history|meaning|describe/i,
    /who invented|when was|where is|which crop|how many types/i,
    /facts about|details of|overview of/i,
    /क्या है|बताओ|समझाओ|परिभाषा|जानकारी|इतिहास|अर्थ/i,
    /कौन|कब|कहाँ|कितने प्रकार/i,
  ],
  calculation: [
    /calculate|compute|estimate|budget|cost|price|profit|loss|margin|expense/i,
    /how much|quantity|measurement|area|yield per|fertilizer amount|seed rate/i,
    /per acre|per hectare|how many bags|total cost/i,
    /गणना|हिसाब|अनुमान|बजट|लागत|मूल्य|लाभ|हानि|खर्च/i,
    /कितना|मात्रा|माप|क्षेत्रफल|उपज|खाद की मात्रा/i,
  ],
  reasoning: [
    /why|reason|cause|effect|because|due to|consequence|result|impact/i,
    /should i|better|worse|compare|difference|versus|vs|between|choice/i,
    /best|optimal|recommend|suggest|advice|guidance|opinion|which one/i,
    /pros and cons|advantages|disadvantages|benefits|drawbacks/i,
    /क्यों|कारण|प्रभाव|परिणाम|वजह से/i,
    /क्या मुझे चाहिए|बेहतर|खराब|तुलना|अंतर|बनाम/i,
    /सबसे अच्छा|सिफारिश|सलाह|राय|कौन सा/i,
  ],
  disease: [
    /disease|infection|pest|fungus|bacteria|virus|pathogen|parasite|insect/i,
    /sick|dying|yellow|brown|spots|wilting|rot|blight|mildew|damage/i,
    /cure|treatment|remedy|medicine|spray|pesticide|fungicide|control/i,
    /leaf curl|powdery mildew|rust|wilt|borer|aphid|whitefly/i,
    /बीमारी|रोग|संक्रमण|कीट|फफूंद|जीवाणु|वायरस/i,
    /बीमार|मर रहा|पीला|धब्बे|मुरझाना|सड़न/i,
    /इलाज|उपचार|दवा|स्प्रे|कीटनाशक|फफूंदनाशक/i,
  ],
  seasonal: [
    /season|monsoon|winter|summer|rain|drought|flood|weather|climate/i,
    /when to plant|when to harvest|best time|sowing time|planting season/i,
    /kharif|rabi|zaid|cropping season/i,
    /मौसम|बारिश|सर्दी|गर्मी|सूखा|बाढ़|जलवायु/i,
    /कब लगाएं|कब काटें|सबसे अच्छा समय|बुवाई का समय/i,
  ],
  emergency: [
    /urgent|emergency|dying|critical|immediately|quickly|asap|help|sos|fast/i,
    /right now|very urgent|desperate|crisis/i,
    /तुरंत|आपातकाल|मर रहा|तत्काल|जल्दी|मदद|एस ओ एस/i,
  ],
  market: [
    /price|market|sell|buy|mandi|rate|selling|purchase|trading|dealer/i,
    /market price|wholesale|retail|profit margin|commission/i,
    /मूल्य|बाज़ार|बेचना|खरीदना|मंडी|दर|विक्रय|खरीद|व्यापार/i,
  ],
  scheme: [
    /government scheme|subsidy|loan|insurance|yojana|pradhan mantri/i,
    /pm kisan|fasal bima|kcc|kisan credit card|mudra|nabard/i,
    /agricultural loan|crop insurance|minimum support price|msp/i,
    /सरकारी योजना|सब्सिडी|ऋण|बीमा|योजना|प्रधानमंत्री/i,
  ],
  irrigation: [
    /irrigation|water|drip|sprinkler|pump|well|borewell|canal/i,
    /watering|moisture|water requirement|irrigation schedule/i,
    /सिंचाई|पानी|ड्रिप|स्प्रिंकलर|पंप|कुआं|बोरवेल|नहर/i,
  ],
  soil: [
    /soil|fertility|nutrients|nitrogen|phosphorus|potassium|npk/i,
    /soil testing|ph level|organic matter|compost|manure/i,
    /मिट्टी|उर्वरता|पोषक तत्व|नाइट्रोजन|फास्फोरस|पोटैशियम|एनपीके/i,
  ],
};

function classifyQuery(userQuery: string): {
  needsThinking: boolean;
  temperature: number;
  topP: number;
  maxTokens: number;
} {
  const query = userQuery.toLowerCase();

  if (QUERY_PATTERNS.dateTime.some(pattern => pattern.test(query)) ||
      QUERY_PATTERNS.emergency.some(pattern => pattern.test(query)) ||
      QUERY_PATTERNS.calculation.some(pattern => pattern.test(query))) {
    return { needsThinking: true, temperature: 0.15, topP: 0.7, maxTokens: 1800 };
  }

  if (QUERY_PATTERNS.disease.some(pattern => pattern.test(query)) ||
      QUERY_PATTERNS.soil.some(pattern => pattern.test(query))) {
    return { needsThinking: true, temperature: 0.25, topP: 0.8, maxTokens: 2000 };
  }

  if (QUERY_PATTERNS.scheme.some(pattern => pattern.test(query))) {
    return { needsThinking: false, temperature: 0.2, topP: 0.8, maxTokens: 2000 };
  }

  return { needsThinking: false, temperature: 0.5, topP: 0.85, maxTokens: 1500 };
}

const LANGUAGE_NAMES: Record<string, string> = {
  "en-IN": "English",
  "hi-IN": "Hindi",
  "bn-IN": "Bengali",
  "gu-IN": "Gujarati",
  "kn-IN": "Kannada",
  "ml-IN": "Malayalam",
  "mr-IN": "Marathi",
  "od-IN": "Odia",
  "pa-IN": "Punjabi",
  "ta-IN": "Tamil",
  "te-IN": "Telugu",
};

// Local keyword match simulated responses (for offline/missing key usage)
function generateMockChatCompletion(query: string, language: string): string {
  const lowercaseQuery = query.toLowerCase();
  const isHindi = language.startsWith("hi");
  
  // Define keyword-response mappings for English
  const englishResponses: Record<string, string> = {
    hello: `<think>User greeted the AI. Acknowledge and ask how we can assist with agricultural practices.</think>Hello! I am **AgroTech**, your AI-powered agricultural advisor. How can I help you today? You can ask me about:
- **Crop sowing and harvesting** guides
- **Pest control** and **disease treatments**
- **Soil health**, **irrigation**, and **fertilizers**
- **Government schemes** and **benefits** for farmers

Feel free to ask your question!`,
    
    rice: `<think>User asked about rice (paddy). Provide detailed rice cultivation tips, common pests, and water management rules.</think>Here is a detailed guide on **Rice (Paddy) Cultivation**:
1. **Soil & Climate**: Clayey loam soil is ideal. Requires warm temperatures (20°C - 35°C) and standing water.
2. **Sowing Time**: 
   - *Kharif (Monsoon)*: June to July
   - *Rabi (Winter)*: November to December
3. **Fertilizer Recommendation**: Apply **120:60:40 kg NPK per hectare**. Apply 50% Nitrogen, 100% Phosphorus, and 100% Potassium as a basal dose during planting. Apply the remaining Nitrogen in two split doses during tillering and panicle initiation.
4. **Common Pests & Diseases**:
   - **Rice Blast**: Treat with *Pseudomonas fluorescens* (biological) or spray Tricyclazole (chemical).
   - **Stem Borer**: Apply Cartap Hydrochloride granules in the field.
5. **Water Management**: Keep standing water of 2-5 cm during tillering to grain-filling stages. Drain water 10 days before harvesting.`,

    wheat: `<think>User asked about wheat. Provide detailed wheat cultivation guidelines, irrigation timing, and rust control.</think>Here is a detailed guide on **Wheat Cultivation**:
1. **Soil & Climate**: Well-drained loamy soils are best. Prefers cool weather during growth and warm, dry weather during ripening.
2. **Sowing Time**: Optimum sowing time is **November 1st to November 25th** (Rabi season).
3. **Fertilizer Recommendation**: Use **120:60:40 kg NPK per hectare**. Apply all Phosphorus and Potassium as basal. Top-dress Nitrogen in two equal splits with the 1st and 2nd irrigations.
4. **Critical Irrigation Stages**:
   - Crown Root Initiation (CRI): 21 days after sowing (Most critical!)
   - Tillering stage: 40-45 days after sowing
   - Late jointing: 60-65 days after sowing
   - Milky stage: 80-100 days after sowing
5. **Rust Disease Control**: For yellow/brown rust, spray **Propiconazole 25 EC** at 0.1% concentration when spots appear.`,

    tomato: `<think>User asked about tomatoes. Discuss leaf mold, late blight, and spacing.</think>Here is an expert advice for **Tomato Cultivation**:
1. **Late Blight Disease**: Causes dark water-soaked spots on foliage.
   - *Treatment*: Spray copper hydroxide or chlorothalonil immediately.
   - *Prevention*: Grow resistant varieties and avoid overhead watering.
2. **Soil Fertility**: Prefers sandy loam soils with pH 6.0 - 7.0. Apply well-decomposed farmyard manure (FYM).
3. **Spacing**: Keep plant-to-plant distance at 45-60 cm and row-to-row at 60-75 cm for proper air circulation.`,

    pest: `<think>User asked about pests/insects. Provide biological and chemical pest management strategies.</think>For effective and safe **Pest Management**, follow these guidelines:
1. **Biological Control (Organic)**:
   - Use **Neem Oil spray** (10,000 ppm) at 3-5 ml per liter of water for sucking pests (aphids, thrips, whiteflies).
   - Install **Yellow Sticky Traps** (10 traps per acre) to monitor and catch insects.
   - Release natural predators like *Trichogramma* cards for caterpillar control.
2. **Chemical Control**:
   - For severe insect infestations, apply **Imidacloprid** or **Cypermethrin** following exact label instructions. Always spray in the early morning or late evening to protect honeybees.`,

    fertilizer: `<think>User asked about fertilizers or NPK. Explain organic compost and NPK management.</think>Here is a guideline for **Fertilizer Management**:
1. **Soil Testing**: Always get your soil tested before applying chemical fertilizers. Soil Health Cards help determine precise deficiencies.
2. **NPK Ratio**:
   - Cereals (Rice, Wheat): General ratio is **4:2:1** (N:P:K).
   - Legumes (Pulses): General ratio is **1:2:1** or **1:2:2** as they fix atmospheric nitrogen.
3. **Organic Inputs**: Mix 5-10 tons of **vermicompost** or farmyard manure (FYM) per acre during field preparation. It improves soil aeration, water-holding capacity, and microbial flora.`,

    scheme: `<think>User asked about government schemes or subsidies. List key schemes like PM-KISAN, PMFBY, and KCC.</think>Here are the key **Indian Government Schemes** designed to support farmers:
1. **PM-KISAN**: Provides direct income support of **₹6,000 per year** in three equal installments to landholding families.
2. **Pradhan Mantri Fasal Bima Yojana (PMFBY)**: Crop insurance scheme providing protection against crop losses due to natural disasters, pests, and diseases with low premiums (2% for Kharif, 1.5% for Rabi).
3. **Kisan Credit Card (KCC)**: Offers short-term credit loans up to ₹3 lakh at subsidized interest rates (as low as 4% after timely repayment).
4. **Soil Health Card Scheme**: Free soil testing every 2 years, recommending optimal fertilizer use.
5. **e-NAM**: Online unified trading platform for agricultural commodities ensuring fair crop prices.`,

    weather: `<think>User asked about weather related farming actions.</think>Farming operations should be planned around weather forecasts:
1. **Rain Forecast**: If rain is expected within 24 hours, postpone fertilizer application, pesticide spraying, and harvesting.
2. **High Temperature**: Increase irrigation frequency for shallow-rooted crops. Apply straw mulch to reduce soil water evaporation.
3. **High Humidity**: Keep a close watch on crops for fungal outbreaks. Ensure correct spacing to allow leaves to dry quickly.`,

    water: `<think>User asked about irrigation/water scheduling.</think>Here are the best practices for **Water and Irrigation Management**:
1. **Drip Irrigation**: Ideal for row crops (vegetables, sugarcane, orchards). It saves up to 50-70% water and applies water directly to plant roots.
2. **Sprinkler Irrigation**: Best for sandy soils and close-sowing crops like wheat, pulses, and oilseeds.
3. **Watering Schedule**:
   - Water during **early morning or late evening** to minimize evaporation losses.
   - Critical stages: Crown root stage in wheat, flowering/tillering in rice, and flowering/fruit set in vegetables.`,
  };

  // Define Hindi responses
  const hindiResponses: Record<string, string> = {
    hello: `<think>उपयोगकर्ता ने नमस्ते किया है। एग्रोटेक के बारे में बताएं और पूछें कि हम कैसे सहायता कर सकते हैं।</think>नमस्ते! मैं **AgroTech** हूँ, आपका AI-संचालित कृषि सलाहकार। आज मैं आपकी क्या मदद कर सकता हूँ? आप मुझसे इनके बारे में पूछ सकते हैं:
- **फसलों की बुवाई और कटाई** की जानकारी
- **कीट नियंत्रण** और **रोगों का उपचार**
- **मिट्टी का स्वास्थ्य**, **सिंचाई**, और **खाद**
- किसानों के लिए **सरकारी योजनाएं** और **अनुदान**

कृपया अपना प्रश्न पूछें!`,

    rice: `<think>उपयोगकर्ता ने धान/चावल के बारे में पूछा। धान की खेती के तरीके, रोग और सिंचाई की जानकारी दें।</think>यहाँ **धान की खेती** के लिए एक विस्तृत मार्गदर्शिका है:
1. **मिट्टी और जलवायु**: मटियार दोमट मिट्टी सबसे अच्छी है। इसके लिए गर्म तापमान (20°C - 35°C) और खेत में खड़े पानी की आवश्यकता होती है।
2. **बुवाई का समय**: 
   - *खरीफ (मानसून)*: जून से जुलाई
   - *रबी (शीतकालीन)*: नवंबर से दिसंबर
3. **खाद की सिफारिश**: **120:60:40 किग्रा NPK प्रति हेक्टेयर** का उपयोग करें। फास्फोरस और पोटाश की पूरी मात्रा बुवाई के समय डालें। नाइट्रोजन को तीन भागों में बांटकर डालें।
4. **प्रमुख रोग और कीट**:
   - **धान का झोंका रोग (ब्लास्ट)**: स्यूडोमोनास फ्लोरेसेंस (जैविक) या ट्राइसाइक्लाजोल (रासायनिक) का छिड़काव करें।
   - **तना छेदक (स्टेम बोरर)**: खेत में कार्टाप हाइड्रोक्लोराइड दानेदार का प्रयोग करें।
5. **जल प्रबंधन**: कल्ले निकलने से लेकर दाना भरने तक खेत में 2-5 सेमी पानी बनाए रखें। कटाई से 10 दिन पहले पानी निकाल दें।`,

    wheat: `<think>उपयोगकर्ता ने गेहूं के बारे में पूछा। गेहूं की खेती, सिंचाई के चरण और रतुआ नियंत्रण की जानकारी दें।</think>यहाँ **गेहूं की खेती** के लिए विस्तृत जानकारी दी गई है:
1. **मिट्टी और जलवायु**: अच्छी जल निकासी वाली दोमट मिट्टी सबसे अच्छी है। विकास के दौरान ठंडी जलवायु और पकते समय गर्म व सूखे मौसम की आवश्यकता होती है।
2. **बुवाई का समय**: सबसे उपयुक्त समय **1 नवंबर से 25 नवंबर** (रबी सीजन) है।
3. **खाद की सिफारिश**: **120:60:40 किग्रा NPK प्रति हेक्टेयर**। नाइट्रोजन की आधी और फास्फोरस व पोटाश की पूरी मात्रा बुवाई के समय डालें। बची नाइट्रोजन पहली और दूसरी सिंचाई पर डालें।
4. **सिंचाई के महत्वपूर्ण चरण**:
   - ताज जड़ निकलने की अवस्था (CRI): बुवाई के 21 दिन बाद (सबसे महत्वपूर्ण सिंचाई!)
   - कल्ले निकलते समय: बुवाई के 40-45 दिन बाद
   - गांठें बनते समय: 60-65 दिन बाद
   - फूल आते और दूधिया अवस्था में: 80-100 दिन बाद
5. **रतुआ रोग (रस्ट) नियंत्रण**: पीला या भूरा रतुआ दिखने पर **प्रोपिकोनाजोल 25 EC** का 0.1% घोल बनाकर छिड़काव करें।`,

    tomato: `<think>उपयोगकर्ता ने टमाटर के बारे में पूछा। टमाटर की खेती और रोगों के बारे में बताएं।</think>**टमाटर की खेती** के लिए विशेषज्ञ सलाह:
1. **पछेती झुलसा (लेट ब्लाइट) रोग**: पत्तियों पर काले पानीदार धब्बे दिखाई देते हैं।
   - *उपचार*: तुरंत कॉपर हाइड्रोक्साइड या कॉपर ऑक्सीक्लोराइड का छिड़काव करें।
   - *रोकथाम*: रोग-प्रतिरोधी किस्में लगाएं और पत्तियों पर सीधे पानी छिड़कने से बचें।
2. **मिट्टी की उर्वरता**: बलुई दोमट मिट्टी जिसका पीएच 6.0 - 7.0 हो, सबसे अच्छी है। खेत तैयार करते समय गोबर की सड़ी खाद डालें।
3. **दूरी**: पौधों के बीच 45-60 सेमी और लाइनों के बीच 60-75 सेमी की दूरी रखें ताकि हवा का आवागमन सही रहे।`,

    pest: `<think>उपयोगकर्ता ने कीट नियंत्रण के बारे में पूछा। जैविक और रासायनिक उपचार बताएं।</think>**कीट प्रबंधन** के लिए निम्नलिखित सुझाव अपनाएं:
1. **जैविक नियंत्रण (ऑर्गेनिक)**:
   - रस चूसने वाले कीटों (जैसे थ्रिप्स, सफेद मक्खी) के लिए **नीम के तेल** (3-5 मिली प्रति लीटर पानी) का छिड़काव करें।
   - कीटों की निगरानी के लिए प्रति एकड़ 10 **पीले चिपचिपे प्रपंच (येलो स्टिकी ट्रैप)** लगाएं।
2. **रासायनिक नियंत्रण**:
   - यदि कीटों का हमला बहुत अधिक हो, तो कृषि विशेषज्ञ की सलाह से **इमिडाक्लोप्रिड** का छिड़काव करें। मित्र कीटों (मधुमक्खियों) को बचाने के लिए हमेशा सुबह जल्दी या शाम को ही छिड़काव करें।`,

    fertilizer: `<think>उपयोगकर्ता ने उर्वरक/NPK के बारे में पूछा। जैविक खाद और रासायनिक खाद की जानकारी दें।</think>**खाद एवं उर्वरक प्रबंधन** के नियम:
1. **मिट्टी परीक्षण**: रासायनिक खाद डालने से पहले मिट्टी की जांच अवश्य करवाएं। सॉयल हेल्थ कार्ड के अनुसार ही खाद डालें।
2. **NPK अनुपात**:
   - अनाज फसलों (धान, गेहूं) के लिए सामान्य अनुपात **4:2:1** (N:P:K) होता है।
   - दलहनी फसलों के लिए नाइट्रोजन की कम मात्रा **1:2:1** अनुपात में दी जाती है।
3. **जैविक खाद**: खेत की तैयारी के समय प्रति एकड़ 5-10 टन **कम्पोस्ट या केंचुआ खाद (वर्मीकम्पोस्ट)** डालें। यह मिट्टी की जल धारण क्षमता को बढ़ाती है।`,

    scheme: `<think>उपयोगकर्ता ने सरकारी योजनाओं के बारे में पूछा। किसान सम्मान निधि, फसल बीमा और केसीसी के बारे में बताएं।</think>किसानों के लिए भारत सरकार की प्रमुख **सरकारी योजनाएं**:
1. **पीएम-किसान (PM-KISAN)**: इसके तहत पात्र किसान परिवारों को प्रति वर्ष **₹6,000** की वित्तीय सहायता तीन किस्तों में सीधे बैंक खाते में दी जाती है।
2. **प्रधानमंत्री फसल बीमा योजना (PMFBY)**: प्राकृतिक आपदाओं, कीटों और बीमारियों से फसल नष्ट होने पर बीमा कवर प्रदान करती है। इसमें प्रीमियम खरीफ के लिए 2% और रबी के लिए 1.5% है।
3. **किसान क्रेडिट कार्ड (KCC)**: किसानों को खेती के लिए बहुत कम ब्याज दर (समय पर भुगतान करने पर 4%) पर ₹3 लाख तक का अल्पकालिक ऋण प्रदान करता है।
4. **मृदा स्वास्थ्य कार्ड (Soil Health Card)**: मिट्टी के पोषक तत्वों की जांच कर खाद की सही मात्रा की सिफारिश करता है।`,

    weather: `<think>उपयोगकर्ता ने मौसम से जुड़े कृषि कार्यों के बारे में पूछा।</think>मौसम के अनुसार कृषि कार्य इस प्रकार नियोजित करें:
1. **बारिश की चेतावनी**: यदि अगले 24 घंटों में बारिश की संभावना हो, तो खाद डालना, दवाओं का छिड़काव करना और फसल काटना टाल दें।
2. **तेज धूप/गर्मी**: फसलों में सिंचाई की आवृत्ति बढ़ाएं। मिट्टी में नमी बनाए रखने के लिए सूखी घास की मल्चिंग (पलवार) करें।
3. **अधिक आर्द्रता**: इस मौसम में फफूंद जनित रोगों का खतरा बढ़ जाता है। हवा के प्रवाह के लिए पौधों के बीच उचित दूरी रखें।`,

    water: `<think>सिंचाई और जल संरक्षण के तरीके बताएं।</think>**सिंचाई और जल प्रबंधन** के सर्वोत्तम तरीके:
1. **टपक सिंचाई (ड्रिप)**: सब्जियों, गन्ना और बागवानी फसलों के लिए सर्वोत्तम। इससे 50-70% तक पानी की बचत होती है और सीधे पौधों की जड़ों में पानी जाता है।
2. **फव्वारा सिंचाई (स्प्रिंकलर)**: गेहूं, दलहन और तिलहन फसलों के लिए उपयुक्त है।
3. **सिंचाई का समय**:
   - हमेशा **सुबह जल्दी या शाम के समय** ही सिंचाई करें ताकि वाष्पीकरण से पानी का नुकसान कम हो।
   - गेहूं में 'ताज मूल' अवस्था और सब्जियों में फूल आते समय नमी की कमी नहीं होनी चाहिए।`,
  };

  const responses = isHindi ? hindiResponses : englishResponses;

  // Find matching keyword
  for (const [key, response] of Object.entries(responses)) {
    if (lowercaseQuery.includes(key)) {
      return response;
    }
  }

  // Multilingual key phrase matching check
  if (lowercaseQuery.includes("गेहूं") || lowercaseQuery.includes("गेंहू")) {
    return responses.wheat;
  }
  if (lowercaseQuery.includes("धान") || lowercaseQuery.includes("चावल")) {
    return responses.rice;
  }
  if (lowercaseQuery.includes("टमाटर") || lowercaseQuery.includes("आलू") || lowercaseQuery.includes("सब्जी")) {
    return responses.tomato;
  }
  if (lowercaseQuery.includes("कीड़ा") || lowercaseQuery.includes("कीट") || lowercaseQuery.includes("दवा")) {
    return responses.pest;
  }
  if (lowercaseQuery.includes("योजना") || lowercaseQuery.includes("अनुदान") || lowercaseQuery.includes("सरकारी")) {
    return responses.scheme;
  }
  if (lowercaseQuery.includes("खाद") || lowercaseQuery.includes("यूरिया")) {
    return responses.fertilizer;
  }
  if (lowercaseQuery.includes("पानी") || lowercaseQuery.includes("सिंचाई")) {
    return responses.water;
  }
  if (lowercaseQuery.includes("बारिश") || lowercaseQuery.includes("मौसम") || lowercaseQuery.includes("हवा")) {
    return responses.weather;
  }

  // Default fallback response
  return isHindi
    ? `<think>उपयोगकर्ता के विशिष्ट प्रश्न के लिए कोई सटीक कीवर्ड नहीं मिला। एक सामान्य कृषि सलाहकार उत्तर प्रदान करें।</think>आपके प्रश्न के लिए यहाँ सामान्य **कृषि दिशा-निर्देश** दिए गए हैं:
1. **नियमित निगरानी**: अपने खेतों का सप्ताह में दो बार निरीक्षण करें ताकि किसी भी कीट या बीमारी का शुरुआती चरण में पता चल सके।
2. **मिट्टी का पोषण**: मिट्टी की उर्वरता बनाए रखने के लिए रासायनिक खादों के साथ-साथ जैविक खाद (जैसे गोबर की खाद या केंचुआ खाद) का प्रचुर मात्रा में प्रयोग करें।
3. **जल प्रबंधन**: फसल की आवश्यकता के अनुसार सिंचाई करें और खेत में पानी का जमाव न होने दें।
4. **मौसम का ध्यान**: कोई भी कृषि कार्य (बुवाई, कटाई, छिड़काव) मौसम के पूर्वानुमान को देखकर ही तय करें।

यदि आपके पास किसी विशिष्ट फसल या बीमारी के बारे में कोई प्रश्न है, तो कृपया फसल का नाम लिखकर पूछें!`
    : `<think>No specific keyword matched the user's query. Provide a general agricultural advisory response.</think>Thank you for your question. Here is a general step-by-step agricultural recommendation for your farm:
1. **Regular Field Monitoring**: Inspect your crops at least twice a week to identify any pest infestations or nutrient deficiencies early.
2. **Balanced Nutrient Management**: Combine chemical fertilizers with organic matter (like vermicompost or compost) to maintain soil health and structure.
3. **Efficient Water Management**: Schedule irrigation based on the crop's growth stage and avoid excessive flooding or waterlogging.
4. **Weather Integration**: Consult local weather advisories before applying fertilizers, spraying crop protectants, or harvesting.

Please let me know if you want detailed information about a specific crop, pest, or government scheme!`;
}

export async function getGeminiChatCompletion(
  request: GeminiChatRequest
): Promise<GeminiChatResponse> {
  try {
    const lastUserMessage = [...request.messages].reverse().find(m => m.role === "user");
    const userQuery = lastUserMessage?.content || "";

    if (!ai) {
      console.warn("Gemini client not initialized, returning mock chat completion");
      const mockContent = generateMockChatCompletion(userQuery, request.language);
      return {
        success: true,
        data: {
          content: mockContent,
          model: "mock-gemini-2.5-flash",
        },
      };
    }

    const languageName = LANGUAGE_NAMES[request.language] || "English";
    const queryConfig = classifyQuery(userQuery);

    // Build context string with current date
    const currentDate = new Date();
    const dateString = currentDate.toLocaleDateString('en-IN', { 
      day: 'numeric', 
      month: 'long', 
      year: 'numeric',
      weekday: 'long'
    });
    
    let contextInfo = `\n\nIMPORTANT CONTEXT:\n- Current Date & Day: ${dateString}`;
    
    if (request.context?.weather) {
      contextInfo += `\n- Current Weather Information: ${request.context.weather}`;
    }
    if (request.context?.plantHealth) {
      contextInfo += `\n- Plant Health Analysis: ${request.context.plantHealth}`;
    }

    // Build enhanced system prompt based on query type
    let systemPrompt = `You are "AgroTech" (Farmer's Helper), an expert Indian agricultural advisor with deep knowledge of:
- Crop cultivation, pest management, and disease control
- Weather patterns and seasonal farming practices
- Soil health, irrigation, and fertilization techniques
- Market trends and pricing for agricultural products
- Government schemes and subsidies for farmers
- Traditional and modern farming methods suitable for India

Your role:
1. Provide practical, actionable advice that farmers can implement immediately
2. Recommend affordable, locally available solutions
3. Consider regional climate, soil types, and water availability
4. Prioritize sustainable and organic methods when possible
5. Always respond in ${languageName} language
6. Keep answers clear, concise, and easy to understand for farmers with varying education levels${contextInfo}`;

    // Add specialized instructions based on thinking mode config
    if (queryConfig.needsThinking) {
      systemPrompt += `\n\nFor this query, think step-by-step and write down your reasoning inside <think>...</think> tags before answering. For example: <think>This is my thinking logic</think>This is my final answer.`;
    } else {
      // Still enforce a short thinking block so the UI has structure
      systemPrompt += `\n\nBegin your response with a brief explanation of your reasoning inside <think>...</think> tags.`;
    }

    // Convert messages format for Gemini SDK (role: 'user' | 'model')
    const geminiContents = request.messages.map(msg => ({
      role: msg.role === "assistant" ? "model" as const : "user" as const,
      parts: [{ text: msg.content }]
    }));

    // Call Gemini API using the new modern SDK
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: geminiContents,
      config: {
        systemInstruction: systemPrompt,
        temperature: queryConfig.temperature,
        maxOutputTokens: queryConfig.maxTokens,
        topP: queryConfig.topP,
      }
    });

    if (!response.text) {
      throw new Error("No text returned from Gemini API");
    }

    return {
      success: true,
      data: {
        content: response.text,
        model: "gemini-2.5-flash",
      },
    };
  } catch (error) {
    console.error("Gemini chat error, falling back to mock chat completion:", error);
    const lastUserMessage = [...request.messages].reverse().find(m => m.role === "user");
    const userQuery = lastUserMessage?.content || "";
    const mockContent = generateMockChatCompletion(userQuery, request.language);
    return {
      success: true,
      data: {
        content: mockContent,
        model: "mock-gemini-2.5-flash",
      },
    };
  }
}
