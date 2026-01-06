import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { Resend } from "npm:resend@4.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface VarianceAlertPayload {
  workOrderName: string;
  strainName: string;
  stage: string;
  variancePercentage: number;
  previousWeight: number;
  currentWeight: number;
  weightUnit: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const resend = new Resend("re_BR8fDyHA_H2RNYnxibGzyjfsDXPqQ2LkT");
    
    const payload: VarianceAlertPayload = await req.json();
    const { workOrderName, strainName, stage, variancePercentage, previousWeight, currentWeight, weightUnit } = payload;

    const recipients = [
      "ryan.m@trimcopro.com",
      "bill.c@trimcopro.com",
      "milan@trimcopro.com",
      "jfarris@trimcopro.com",
      "viviana.v@trimcopro.com",
    ];

    const subject = `${workOrderName} - ${strainName} Needs Attention`;
    
    const emailBody = `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
          <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
            <h2 style="color: #be123c; border-bottom: 2px solid #be123c; padding-bottom: 10px;">Variance Alert</h2>
            
            <div style="background-color: #fef2f2; border-left: 4px solid #be123c; padding: 15px; margin: 20px 0;">
              <p style="margin: 0; font-size: 16px; font-weight: bold; color: #be123c;">
                Attention Required: Variance exceeds acceptable threshold
              </p>
            </div>

            <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; font-weight: bold; width: 40%;">Work Order:</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${workOrderName}</td>
              </tr>
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; font-weight: bold;">Strain Name:</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${strainName}</td>
              </tr>
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; font-weight: bold;">Stage:</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${stage}</td>
              </tr>
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; font-weight: bold;">Variance:</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; color: #be123c; font-weight: bold;">${variancePercentage.toFixed(2)}%</td>
              </tr>
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; font-weight: bold;">Previous Weight:</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${previousWeight.toFixed(2)} ${weightUnit}</td>
              </tr>
              <tr>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb; font-weight: bold;">Current Weight:</td>
                <td style="padding: 10px; border-bottom: 1px solid #e5e7eb;">${currentWeight.toFixed(2)} ${weightUnit}</td>
              </tr>
            </table>

            <div style="background-color: #f9fafb; padding: 15px; margin: 20px 0; border-radius: 5px;">
              <p style="margin: 0; font-size: 14px; color: #6b7280;">
                <strong>Note:</strong> This alert was automatically generated because the variance exceeds the acceptable 3% threshold or the weight increased from the previous stage.
              </p>
            </div>

            <p style="margin-top: 30px; font-size: 14px; color: #6b7280;">
              Please review this work order and determine the cause of the variance before continuing with additional stages.
            </p>
          </div>
        </body>
      </html>
    `;

    const result = await resend.emails.send({
      from: "Trimco Alerts <Trimcoalerts@trimcopro.com>",
      to: recipients,
      subject: subject,
      html: emailBody,
    });

    console.log(`Email sent to ${recipients.length} recipients:`, result);

    return new Response(
      JSON.stringify({ success: true, message: "Alerts sent successfully" }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in variance-alert function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});