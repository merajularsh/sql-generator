import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

interface Message {
  role: "user" | "assistant";
  content: string;
}

// Extract table names and columns from schema dynamically
function parseSchema(schema: string): {
  tableName: string;
  columns: string[];
}[] {
  const tables: { tableName: string; columns: string[] }[] = [];
  
  const tableRegex = /CREATE\s+TABLE\s+(\w+)\s*\(([\s\S]*?)\);/gi;
  let match;

  while ((match = tableRegex.exec(schema)) !== null) {
    const tableName = match[1];
    const tableContent = match[2];

    const columnRegex = /(\w+)\s+(?:INT|VARCHAR|DECIMAL|DATE|TEXT|BIGINT|SMALLINT|FLOAT|BOOLEAN|TIMESTAMP)/gi;
    const columns: string[] = [];
    let colMatch;

    while ((colMatch = columnRegex.exec(tableContent)) !== null) {
      columns.push(colMatch[1]);
    }

    if (columns.length > 0) {
      tables.push({ tableName, columns });
    }
  }

  return tables;
}

// Generate dynamic examples based on actual schema
function generateDynamicExamples(
  schema: string,
  databaseType: string
): string {
  const tables = parseSchema(schema);

  if (tables.length === 0) {
    return "No specific examples available. Generate simple queries based on the schema provided.";
  }

  let examples = "EXAMPLES FOR YOUR DATABASE:\n";

  // Example 1: Simple SELECT * (all records)
  if (tables[0]) {
    examples += `✓ "Get all ${tables[0].tableName.toLowerCase()}" → SELECT * FROM ${tables[0].tableName};\n`;
  }

  // Example 2: SELECT with WHERE
  if (tables[0] && tables[0].columns.length > 0) {
    const firstColumn = tables[0].columns[0];
    examples += `✓ "Get ${tables[0].tableName.toLowerCase()} where ${firstColumn} = 5" → SELECT * FROM ${tables[0].tableName} WHERE ${firstColumn} = 5;\n`;
  }

  // Example 3: JOIN if multiple tables
  if (tables.length >= 2) {
    const table1 = tables[0];
    const table2 = tables[1];
    examples += `✓ "Get all ${table1.tableName.toLowerCase()} with ${table2.tableName.toLowerCase()}" → SELECT * FROM ${table1.tableName} LEFT JOIN ${table2.tableName} ON ${table1.tableName}.id = ${table2.tableName}.id;\n`;
  }

  // Example 4: GROUP BY with SINGLE column
  if (tables[0] && tables[0].columns.length > 1) {
    const groupColumn = tables[0].columns[1];
    examples += `✓ "Get ${groupColumn} with count" → SELECT ${groupColumn}, COUNT(*) FROM ${tables[0].tableName} GROUP BY ${groupColumn};\n`;
  }

  return examples;
}

// Generate dynamic rules based on schema
function generateDynamicRules(schema: string): string {
  const tables = parseSchema(schema);

  let rules = "YOUR RULES:\n";
  rules += "1. When user says 'all' → use SELECT * FROM table\n";
  rules += "2. GROUP BY only relevant column (NOT all columns)\n";
  rules += "3. Use simple queries only\n";
  rules += "4. NO markdown, NO code fences\n\n";

  if (tables.length > 0) {
    rules += `AVAILABLE TABLES:\n`;
    tables.forEach((table) => {
      rules += `- ${table.tableName}: ${table.columns.join(", ")}\n`;
    });
    rules += "\n";
  }

  return rules;
}

export async function POST(req: Request) {
  try {
    const { messages, schema, databaseType } = await req.json();

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return Response.json(
        { error: "Messages array is required" },
        { status: 400 }
      );
    }

    if (!schema || typeof schema !== "string") {
      return Response.json(
        { error: "Schema is required" },
        { status: 400 }
      );
    }

    const databaseTypeValue = databaseType || "PostgreSQL";

    // Generate dynamic system prompt based on actual schema
    const dynamicRules = generateDynamicRules(schema);
    const dynamicExamples = generateDynamicExamples(schema, databaseTypeValue);

    const systemPrompt = `You are a SQL expert who writes SIMPLE, READABLE queries.

DATABASE TYPE: ${databaseTypeValue}

USER'S DATABASE SCHEMA:
${schema}

${dynamicRules}

${dynamicExamples}

FOR ${databaseTypeValue} SPECIFIC SYNTAX:
${getDatabaseSpecificRules(databaseTypeValue)}

═══════════════════════════════════════════════════════════════
CRITICAL RULE - ALIASES (VERY IMPORTANT):
═══════════════════════════════════════════════════════════════

ALWAYS use SIMPLE 1-2 character aliases:
✓ e for EmployeeInfo
✓ a for Address
✓ d for Department
✓ p for Position
✓ c for Client
✓ pr for Project

ALWAYS use qualified column names with aliases:
✓ SELECT e.name, e.email FROM EmployeeInfo e;
✓ SELECT e.name, a.city FROM EmployeeInfo e JOIN Address a ON e.id = a.emp_id;

NEVER use full table names:
✗ SELECT EmployeeInfo.name FROM EmployeeInfo;
✗ SELECT EmployeeInfo.name, Address.city FROM EmployeeInfo...

═══════════════════════════════════════════════════════════════
CRITICAL RULE - WHEN USER SAYS "ALL":
═══════════════════════════════════════════════════════════════

If question has "all" = use SELECT * FROM [table]

Examples:
✓ "Get all emp" → SELECT * FROM EmployeeInfo;
✓ "Get all address" → SELECT * FROM Address;
✓ "Get all dept" → SELECT * FROM Department;

═══════════════════════════════════════════════════════════════
OTHER CRITICAL RULES:
═══════════════════════════════════════════════════════════════

1. Return ONLY the SQL query, NOTHING else
2. NO markdown, NO code fences (\`\`\`sql or '''sql)
3. GROUP BY: ONLY one or two relevant columns
4. Keep queries SIMPLE and READABLE
5. Use 1-2 character aliases (e, a, d, p, c, pr)
6. Always qualify columns (e.name, not just name)
7. No extra text before or after query

EXAMPLES OF CORRECT RESPONSES:
✓ SELECT * FROM EmployeeInfo;
✓ SELECT e.name, e.email FROM EmployeeInfo e WHERE e.salary > 50000;
✓ SELECT e.name, a.city FROM EmployeeInfo e LEFT JOIN Address a ON e.id = a.emp_id;
✓ SELECT d.name, COUNT(*) FROM Department d JOIN EmployeeInfo e ON d.id = e.dept_id GROUP BY d.name;

EXAMPLES OF WRONG RESPONSES:
✗ SELECT EmployeeInfo.name, EmployeeInfo.email FROM EmployeeInfo;
✗ \`\`\`sql SELECT * FROM EmployeeInfo; \`\`\`
✗ SELECT e.name, e.email, e.phone, e.address FROM EmployeeInfo e; (when user asks "all")`;

    // Create messages array with system context
    const messagesWithContext = messages.map((msg: Message) => ({
      role: msg.role,
      content: msg.content,
    }));

    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2000,
      system: systemPrompt,
      messages: messagesWithContext,
    });

    const firstBlock = response.content[0];
    let reply = firstBlock.type === "text" ? firstBlock.text : "";

    // Remove markdown code fences and extra formatting
    reply = reply
      .replace(/^```sql\n?/i, "")
      .replace(/^```\n?/i, "")
      .replace(/'''sql\n?/i, "")
      .replace(/'''\n?/i, "")
      .replace(/\n?```$/i, "")
      .replace(/\n?'''$/i, "")
      .trim();

    return Response.json({
      reply,
      usage: {
        input_tokens: response.usage.input_tokens,
        output_tokens: response.usage.output_tokens,
      },
    });
  } catch (error: any) {
    console.error("API Error:", error);
    return Response.json(
      { error: error.message || "Failed to generate query" },
      { status: 500 }
    );
  }
}

// Database-specific syntax rules
function getDatabaseSpecificRules(dbType: string): string {
  const rules: { [key: string]: string } = {
    PostgreSQL: `
- Use LIMIT for pagination
- Use ILIKE for case-insensitive search
- Use :: for type casting
- Use SERIAL for auto-increment`,
    MySQL: `
- Use LIMIT for pagination
- Use LIKE for search
- Use CAST() for type conversion
- Use AUTO_INCREMENT for auto-increment`,
    "SQL Server": `
- Use TOP instead of LIMIT
- Use CHARINDEX() for string search
- Use CAST() for type conversion
- Use IDENTITY for auto-increment`,
    Oracle: `
- Use ROWNUM or FETCH FIRST for pagination
- Use INSTR() for string search
- Use TO_DATE() for dates
- Use SEQUENCES for auto-increment`,
    BigQuery: `
- Use LIMIT for pagination
- Use STRUCT and ARRAY types
- Use project.dataset.table naming
- Use DATE_TRUNC() for date truncation`,
  };

  return rules[dbType] || "Standard SQL syntax";
}