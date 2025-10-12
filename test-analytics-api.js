/**
 * Test Analytics API
 * Quick test to see if the analytics API is working
 */

const BASE_URL = 'http://localhost:3000';

async function testAnalyticsAPI() {
  console.log('Testing Procurement Analytics API...\n');

  try {
    console.log('1. Testing basic analytics call (last 30 days)...');
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);
    
    const params = new URLSearchParams({
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    });

    const response = await fetch(`${BASE_URL}/api/procurement/analytics?${params.toString()}`);
    
    console.log(`Status: ${response.status} ${response.statusText}`);
    console.log(`Content-Type: ${response.headers.get('content-type')}`);
    
    if (response.ok) {
      const data = await response.json();
      console.log('\n✅ Success! Response structure:');
      console.log('- Summary:', Object.keys(data.summary || {}));
      console.log('- Top Suppliers:', data.topSuppliers?.length || 0, 'items');
      console.log('- Monthly Trends:', data.monthlyTrends?.length || 0, 'months');
      console.log('- Processing Times:', data.processingTimes ? 'Present' : 'Missing');
      console.log('- Top Items:', data.topItems?.length || 0, 'items');
      console.log('- Supplier Performance:', data.supplierPerformance?.length || 0, 'items');
      console.log('\nFull response:');
      console.log(JSON.stringify(data, null, 2));
    } else {
      const errorText = await response.text();
      console.error('\n❌ Failed!');
      console.error('Error response:', errorText);
    }
  } catch (error) {
    console.error('\n❌ Error:', error);
  }
}

testAnalyticsAPI();
