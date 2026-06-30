import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const payload = await req.json();
    console.log("Received property estimate tool request:", payload);

    // As per task instructions, the endpoint receives: property_address, call_id
    const { property_address, call_id } = payload;

    if (!property_address) {
      return NextResponse.json(
        { error: "property_address is required" },
        { status: 400 },
      );
    }

    // Return mock data for the property estimate
    const mockData = {
      estimated_value_range: "$480,000 to $520,000",
      comparable_recent_sales: 5,
      average_days_on_market: 14,
      message_to_agent: `Based on recent sales in the area for ${property_address}, homes like this are going for around $480,000 to $520,000.`,
    };

    return NextResponse.json(mockData);
  } catch (error) {
    console.error("Property estimate tool error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
