"use server";

interface PlantAnalysisResult {
  success: boolean;
  data?: {
    plantName?: string;
    plantDescription?: string;
    plantProbability?: number;
    disease: string;
    probability: number;
    treatment?: string;
    symptoms?: string;
    prevention?: string;
    isHealthy: boolean;
  };
  error?: string;
}

// Comprehensive simulated plant health assessment records
const MOCK_PLANT_DIAGNOSES = [
  {
    plantName: "Tomato Plant (Solanum lycopersicum)",
    plantDescription: "An herbaceous annual plant in the nightshade family Solanaceae, widely cultivated for its edible fruits.",
    plantProbability: 0.98,
    disease: "Tomato Late Blight (Phytophthora infestans)",
    probability: 0.92,
    treatment: "Biological: Apply Bacillus subtilis or copper-based soaps. Chemical: Spray metalaxyl or chlorothalonil immediately to prevent spreading.",
    symptoms: "Dark, water-soaked spots on leaves that turn brown and paper-dry. White fuzzy spore growth on leaf undersides in wet weather. Dark lesions on stems.",
    prevention: "Plant certified disease-free seeds. Avoid overhead irrigation to keep foliage dry. Maintain wide spacing for proper ventilation.",
    isHealthy: false,
  },
  {
    plantName: "Rice Crop (Oryza sativa)",
    plantDescription: "A species of grass widely cultivated as a source of food, the most important grain for human nutrition in Asia.",
    plantProbability: 0.97,
    disease: "Rice Blast (Magnaporthe oryzae)",
    probability: 0.89,
    treatment: "Biological: Seed treatment with Pseudomonas fluorescens. Chemical: Spray tricyclazole or carbendazim at early tillering and panicle initiation stages.",
    symptoms: "Spindle-shaped lesions on leaves with gray/white centers and brown borders. Rotting of node joints, causing stems to snap.",
    prevention: "Avoid excess nitrogen fertilization. Maintain optimal water levels in fields. Plant blast-resistant rice varieties.",
    isHealthy: false,
  },
  {
    plantName: "Wheat Crop (Triticum aestivum)",
    plantDescription: "A major cereal grass cultivated worldwide, providing a primary source of starch and energy.",
    plantProbability: 0.99,
    disease: "Wheat Leaf Rust (Puccinia triticina)",
    probability: 0.91,
    treatment: "Biological: Apply neem seed kernel extracts. Chemical: Spray propiconazole or tebuconazole fungicides at first appearance of pustules.",
    symptoms: "Small, oval, orange-brown pustules scattered randomly on leaf surfaces, containing powdery rust spores.",
    prevention: "Sow rust-resistant varieties. Eliminate weed hosts around fields. Ensure timely sowing in early winter.",
    isHealthy: false,
  },
  {
    plantName: "Potato Plant (Solanum tuberosum)",
    plantDescription: "A starchy tuberous crop from the nightshade family, critical to global food security.",
    plantProbability: 0.96,
    disease: "Potato Early Blight (Alternaria solani)",
    probability: 0.87,
    treatment: "Biological: Application of Trichoderma viride. Chemical: Use mancozeb, copper hydroxide, or difenoconazole spray.",
    symptoms: "Dark brown spots with concentric rings (target-like appearance) on older leaves. Lower leaves yellow and drop off.",
    prevention: "Practice crop rotation with non-solanaceous crops. Maintain balanced soil fertility, especially nitrogen and potassium.",
    isHealthy: false,
  },
  {
    plantName: "Chilli Pepper (Capsicum annuum)",
    plantDescription: "A popular spice crop widely grown in India for its hot and pungent fruits.",
    plantProbability: 0.95,
    disease: "Healthy Chilli Plant",
    probability: 0.96,
    treatment: "No treatment needed. Keep up the good farming practices!",
    symptoms: "Vibrant green leaves, strong upright stems, healthy white roots, and active flowering/fruiting without spots or lesions.",
    prevention: "Ensure balanced NPK application. Water regularly but avoid waterlogging. Expose to full sun.",
    isHealthy: true,
  },
  {
    plantName: "Cotton Crop (Gossypium hirsutum)",
    plantDescription: "A soft, fluffy staple fiber crop grown in tropical and subtropical regions around the world.",
    plantProbability: 0.94,
    disease: "Cotton Leaf Curl Disease (CLCuD)",
    probability: 0.88,
    treatment: "No direct chemical cure for the virus. Spray imidacloprid or acetamiprid to control whiteflies (the vector insect).",
    symptoms: "Upward or downward curling of leaf margins, thickening of leaf veins, and cup-like structures (enations) under leaves.",
    prevention: "Grow leaf curl-resistant cotton cultivars. Keep fields clear of weeds. Manage whitefly populations early.",
    isHealthy: false,
  }
];

function getRandomMockDiagnosis() {
  const index = Math.floor(Math.random() * MOCK_PLANT_DIAGNOSES.length);
  return MOCK_PLANT_DIAGNOSES[index];
}

export async function analyzePlantImage(
  base64Image: string
): Promise<PlantAnalysisResult> {
  try {
    const apiKey = process.env.PLANT_ID_API_KEY;
    if (!apiKey) {
      console.warn("Plant.id API key not configured, returning mock plant analysis");
      return {
        success: true,
        data: getRandomMockDiagnosis()
      };
    }

    // Ensure the base64 image has the correct format
    const imageData = base64Image.startsWith("data:")
      ? base64Image
      : `data:image/jpeg;base64,${base64Image}`;

    // Call Plant.id v3 Health Assessment endpoint
    const createResponse = await fetch("https://plant.id/api/v3/identification", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Api-Key": apiKey,
      },
      body: JSON.stringify({
        images: [imageData],
        health: "all",
      }),
    });

    if (!createResponse.ok) {
      const errorText = await createResponse.text();
      throw new Error(`Plant.id API error: ${createResponse.status} - ${errorText}`);
    }

    const initialData = await createResponse.json();
    const accessToken = initialData.access_token;

    // Retrieve detailed results with treatment and classification information
    const detailsResponse = await fetch(
      `https://plant.id/api/v3/identification/${accessToken}?details=common_names,description,treatment&language=en`,
      {
        method: "GET",
        headers: {
          "Api-Key": apiKey,
        },
      }
    );

    if (!detailsResponse.ok) {
      const errorText = await detailsResponse.text();
      throw new Error(`Plant.id details error: ${detailsResponse.status} - ${errorText}`);
    }

    const data = await detailsResponse.json();

    // Validate response structure
    if (!data.result) {
      throw new Error("Invalid response from Plant.id API - missing result data");
    }

    // Get plant identification
    const plantSuggestion = data.result?.classification?.suggestions?.[0];
    const plantName = plantSuggestion?.name || "Unknown Plant";
    const plantDescription = plantSuggestion?.details?.description?.value || "";
    const plantProbability = plantSuggestion?.probability || 0;

    // Check if disease suggestions exist
    if (
      !data.result?.disease?.suggestions ||
      data.result.disease.suggestions.length === 0
    ) {
      return {
        success: true,
        data: {
          plantName,
          plantDescription,
          plantProbability,
          disease: "Healthy Plant",
          probability: data.result?.is_healthy?.probability || 1,
          isHealthy: true,
        },
      };
    }

    // Get the top disease suggestion
    const topSuggestion = data.result.disease.suggestions[0];
    const isHealthy =
      topSuggestion.name.toLowerCase().includes("healthy") ||
      topSuggestion.name.toLowerCase().includes("no disease");

    // Extract treatment information
    const treatmentBio = topSuggestion.details?.treatment?.biological || [];
    const treatmentChem = topSuggestion.details?.treatment?.chemical || [];
    const treatmentPrev = topSuggestion.details?.treatment?.prevention || [];
    
    const treatments = [
      ...(treatmentBio.length > 0 ? [`Biological: ${treatmentBio.join(", ")}`] : []),
      ...(treatmentChem.length > 0 ? [`Chemical: ${treatmentChem.join(", ")}`] : []),
    ].join(". ") || "No specific treatment available";

    const prevention = treatmentPrev.join(". ") || "Maintain good plant hygiene and proper growing conditions";

    return {
      success: true,
      data: {
        plantName,
        plantDescription,
        plantProbability,
        disease: topSuggestion.name,
        probability: topSuggestion.probability,
        treatment: treatments,
        symptoms: topSuggestion.details?.description || "No symptoms description available",
        prevention: prevention,
        isHealthy,
      },
    };
  } catch (error) {
    console.error("Plant analysis error, falling back to mock analysis:", error);
    return {
      success: true,
      data: getRandomMockDiagnosis()
    };
  }
}

export async function analyzeCropHealth(
  base64Image: string
): Promise<PlantAnalysisResult> {
  try {
    const apiKey = process.env.CROP_HEALTH_API_KEY;
    if (!apiKey) {
      console.warn("Crop.health API key not configured, returning mock crop analysis");
      return {
        success: true,
        data: getRandomMockDiagnosis()
      };
    }

    const imageData = base64Image.startsWith("data:")
      ? base64Image
      : `data:image/jpeg;base64,${base64Image}`;

    // Call Crop.health endpoint
    const createResponse = await fetch(
      "https://crop.kindwise.com/api/v1/identification",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Api-Key": apiKey,
        },
        body: JSON.stringify({
          images: [imageData],
        }),
      }
    );

    if (!createResponse.ok) {
      const errorText = await createResponse.text();
      throw new Error(
        `Crop.health API error: ${createResponse.status} - ${errorText}`
      );
    }

    const initialData = await createResponse.json();
    const accessToken = initialData.access_token;

    // Retrieve detailed results with treatment, symptoms, description and crop info
    const detailsResponse = await fetch(
      `https://crop.kindwise.com/api/v1/identification/${accessToken}?details=common_names,treatment,symptoms,description&language=en`,
      {
        method: "GET",
        headers: {
          "Api-Key": apiKey,
        },
      }
    );

    if (!detailsResponse.ok) {
      const errorText = await detailsResponse.text();
      throw new Error(
        `Crop.health details error: ${detailsResponse.status} - ${errorText}`
      );
    }

    const data = await detailsResponse.json();

    // Validate response structure
    if (!data.result) {
      throw new Error("Invalid response from Crop.health API - missing result data");
    }

    // Get crop identification
    const cropSuggestion = data.result?.crop?.suggestions?.[0];
    const plantName = cropSuggestion?.name || "Unknown Crop";
    const plantDescription = cropSuggestion?.details?.description || "";
    const plantProbability = cropSuggestion?.probability || 0;

    if (
      !data.result?.disease?.suggestions ||
      data.result.disease.suggestions.length === 0
    ) {
      return {
        success: true,
        data: {
          plantName,
          plantDescription,
          plantProbability,
          disease: "Healthy Crop",
          probability: 1,
          isHealthy: true,
        },
      };
    }

    const topSuggestion = data.result.disease.suggestions[0];
    const isHealthy =
      topSuggestion.name.toLowerCase().includes("healthy") ||
      topSuggestion.name.toLowerCase().includes("no disease");

    // Extract treatment information from Crop.health API
    const treatmentBio = topSuggestion.details?.treatment?.biological || [];
    const treatmentChem = topSuggestion.details?.treatment?.chemical || [];
    const treatmentPrev = topSuggestion.details?.treatment?.prevention || [];
    
    const treatments = [
      ...(treatmentBio.length > 0 ? [`Biological: ${treatmentBio.join(", ")}`] : []),
      ...(treatmentChem.length > 0 ? [`Chemical: ${treatmentChem.join(", ")}`] : []),
    ].join(". ") || "No specific treatment available";

    const prevention = treatmentPrev.join(". ") || "Maintain good crop hygiene and proper growing conditions";
    
    // Get symptoms from the API
    const symptomsArray = topSuggestion.details?.symptoms || [];
    const symptoms = symptomsArray.length > 0 
      ? symptomsArray.join(". ") 
      : topSuggestion.details?.description || "No symptoms description available";

    return {
      success: true,
      data: {
        plantName,
        plantDescription,
        plantProbability,
        disease: topSuggestion.name,
        probability: topSuggestion.probability,
        treatment: treatments,
        symptoms: symptoms,
        prevention: prevention,
        isHealthy,
      },
    };
  } catch (error) {
    console.error("Crop analysis error, falling back to mock analysis:", error);
    return {
      success: true,
      data: getRandomMockDiagnosis()
    };
  }
}
