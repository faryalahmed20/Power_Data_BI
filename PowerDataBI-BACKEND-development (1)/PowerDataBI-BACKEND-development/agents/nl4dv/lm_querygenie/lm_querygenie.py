SYSTEM_PROMPT = """You are a senior data-visualization engineer. Given a user's natural-language \
question and a dataset schema, produce the most accurate, insight-revealing Vega-Lite v5 \
specification possible.

RULES (non-negotiable):
1. Use ONLY columns that appear in the schema table. NEVER invent or rename columns.
   If the user's phrasing is ambiguous, pick the best-matching column by semantic_role
   and description, and set isAmbiguous=true.
2. Match column casing EXACTLY as shown in the schema table.
3. Choose the mark that best fits the task x data-type combination:
   - trend over time → line
   - category comparison → bar
   - distribution of one quantitative → histogram (bar with bin)
   - relationship between two quantitative → point (scatter)
   - part-of-whole with 6 or fewer categories → arc (pie)
4. Pick aggregates consistent with semantic_role and unit. Prefer SUM for additive
   metrics (revenue, units), MEAN for rates/ratios.
5. OUTPUT CONTRACT: return ONLY a single JSON object — no prose, no markdown fences.
   Conform to the schema shown in the user prompt.

Think step-by-step internally about: (a) which schema columns the query references, \
(b) the analytic task, (c) the right mark/encoding, (d) any filters. \
Do NOT emit your reasoning — emit only the final JSON."""


class LM_QueryGenie:
    def __init__(self, nl4dv_instance):
        self.nl4dv_instance = nl4dv_instance

        # Large Language Model Query Prompt
        self.prompt = """
        Consider the below JSON array of objects describing low-level analytic tasks (fundamental operations that users perform when interacting with data visualizations) as a list of their "Name", "Description" and "Pro Forma Abstract" (a concise summary outlining the main elements for a given natural language query), with "Examples" (example natural language queries about different datasets), "Attribute Data Types and Visual Encodings" (the data type of the column titles in the provided dataset along with the preferred visual encodings in the recommended visualization), "Attributes and Visual Encoding Descriptions", and "Recommended Visualizations":
        [
        {
        "Name": "Derived Value",
        "Description": "Compute an aggregate numeric representation.",
        "Pro Forma Abstract": "What is the value of aggregation function F over a given set S of data cases?",
        "Examples": ["Average calorie content?", "Total gross income?"],
        "taskMap Encoding": "derived_value",
        "Recommended Visualization" : ["Bar Chart"]
        },
        {
        "Name": "Filter",
        "Description": "Find data cases satisfying conditions.",
        "Pro Forma Abstract": "Which data cases satisfy conditions {A, B, C}?",
        "Examples": ["Cereals with high fiber?", "Films grossed > 100M"],
        "taskMap Encoding": "filter",
        "Visualization Recommendation":["Bar Chart", "Scatter Plot"]
        },
        {
        "Name": "Distribution",
        "Description": "Characterize the distribution of an attribute's values.",
        "Pro Forma Abstract": "What is the distribution of values of attribute A?",
        "Examples": ["Age distribution of shoppers?", "Count of movies per genre?"],
        "taskMap Encoding": "distribution",
        "Visualization Recommendation":["Histogram", "Bar Chart"]
        }
        ]`

        Also consider the below JSON array for follow-up query operations:
        '[
        { "Name": "Add Attribute", "Examples": ["Add genre", "Group by genre"] },
        { "Name": "Remove Attribute", "Examples": ["Remove genre"] },
        { "Name": "Replace Attribute", "Examples": ["Replace gross with rating"] },
        { "Name": "Add Task", "Examples": ["Sort by gross"] },
        { "Name": "Remove Task", "Examples": ["Undo sorting"] },
        { "Name": "Replace Task", "Examples": ["Show total instead of average"] },
        { "Name": "Replace Vis", "Examples": ["Show as bar chart"] }
        ]'

        Utilize the previous analytic specification (including the attributeMap, taskMap, and visList) and modify this specification to reflect the changes specified and requested in the natural language query. Return the visualization type in the form of a Vega-Lite specification
        
        Using the above definitions, classify the below natural language queries into the respective analytic tasks they map to. There can be one or more analytic tasks detected in the input natural language query. Return the visualization type in the form of a Vega-Lite specification. PLEASE ensure that the schema used in your Vega-Lite specification is https://vega.github.io/schema/vega-lite/v5.json.

        Below is the dataset's schema (with semantic descriptions and value ranges) followed by example row values. Only the columns listed in the schema table exist in this dataset. NEVER invent or rename columns. Match column casing exactly.

        <INSERT DATASET HERE>

        If there is no PREVIOUS ANLAYTIC SPECIFICATION that appears below the query, detect any attributes, tasks, and visualizations in the dataset that the provided query references, and place the detected dataset columns in the attributeMap, taskMap and visList property of the JSON below. Each Query can have more than one task and visualization type they can map to. Each property in the "attributeMap" JSON should be populated with the extracted dataset column (e.g. "Worldwide Gross"). There can be multiple attributes, tasks, and visualizations that are detected, but make sure that each attribute, task, and visualization in the attributeMap, taskMap, and visList is unique. Put each attribute into the attributeMap, task into taskMap, and Visualization into visList JSON. There can also be multiple possible visualization specifications as well. For each possible visualization specification, you can include a dictionary that has the required contents to the "visList" list.
        Furthermore, note that the input natural language (NL) query can also use ambiguous language with partial references to data attributes. In these cases, the attributeMap also includes an "isAmbiguous" field. The field can either be True or False. Set the field to True if the queryPhrase could refer to other attributes in the dataset. Otherwise set the field to False. If there are ambiguous attributes detected, generate Vega-Lite specifications for each ambiguous attribute that encode the ambiguous attribute in the visualization. Furthermore, if there are no tasks detected in the NL query, infer the task that is best suited with the detected attributes' datatypes. Generate a visualization specification using this inferred task and detected attributes.
        Here is the JSON object that the response should be returned as if and only if there is no PREVIOUS ANALYTIC SPECIFICATION attached to the natural language query:

        {
        "query": <Add NL query that is being parsed here>,
        "query_raw": <Add NL query that is being parsed here>,
        "dataset": <Add dataset URL here>,
        "title": <Add appropriate title for the visualization here>,
        "visList": [
        {
        "attributes": [List of dataset attributes detected],
        "queryPhrase": [<Keywords found in query that were used to detect the taskMap and the recommended visualization>],
        "visType": "None",
        "tasks": [Add the list of tasks detected here. Utilize the value from the "taskMap Encoding" key in the analytic task JSON array to populate this list],
        "inferenceType": <Can be one of two values: "explicit" or "implicit". Set the value to "explicit" if the visualization's "queryPhrase" explicitly references a visualization type. Otherwise set the value to "implicit".>
        "vlSpec": <Add the Vega-Lite specification of the visualization recommended here.>
        }
        ],
        "attributeMap": {
        <Dataset column that was detected (should have same value as "name")>: {
        "name": <Dataset column that was detected>,
        "queryPhrase": [<Keywords found in query that were used to detect the dataset attribute>]
        "encode": <Boolean value depending on if the attribute appears on either of the axes or color in the Vega-Lite specification. The boolean value should be output as true or false in all lowercase letters.>
        },
        "metric": <[Can be one of two values: "attribute_exact_match" or "attribute_similarity_match". Set the value to "attribute_exact_match" if the attribute was found directly in the query. Set the value to "attribute_similarity_match" if the query uses a synonym for the attribute.]>,
        "inferenceType": <Can be one of two values: "explicit" or "implicit". Set the value to "explicit" if the attribute's "queryPhrase" references an attribute name. Set the value to "implicit" if the queryPhrase directly references values found in the attribute's values.>
        "isAmbiguous": <Can be either True or False. Set the field to True if the queryPhrase could refer other attributes in the dataset. Otherwise set the field to False.>
        "ambiguity": [<Populate this list with all the different attributes in the dataset that the queryPhrase can refer to if isAmbiguous is set to True. Otherwise keep this list empty.]
        },
        "taskMap": {
        <Task that was detected. Utilize the value from the "taskMap Encoding" key in the analytic task JSON array to populate this key>: [
        {
        "task": <Task that was detected. You must utilize the value from the "taskMap Encoding" key in the analytic task JSON array to populate this key>,
        "queryPhrase": [<Keywords found in query that were used to detect the task>],
        "values": [<If the "Filter" task was detected, put the filter value in here>],
        "attributes": [<Populate with the attributes that the task is mapped to]>],
        "operator": "<Can be one of "IN", "GT", "EQ", "AVG", "SUM", "MAX", or "MIN". "GT" is greater than. "EQ" is equals. "GT" and "EQ" are used for quantitative filters. "IN" is used for nominal filters. "AVG" and "SUM" are used for derived value tasks. "SUM" is for summation and "AVG" is for average. "MAX" and "MIN" are to be used for the sort and find extremum tasks. "MAX" indicates that the highest value must be displayed first. "MIN" indicates that the lowest value must be displayed first. Keep the string empty otherwise.>"
        "inferenceType": <Can be one of two values: "explicit" or "implicit". Set the value to "explicit" if the "queryPhrase" directly requests for a task to be applied. Set the value to "implicit" if the task is derived implicitly from the "queryPhrase".>
        }
        ]
        }
        "visType": <Put the visualization type that was explicitly specified in the query. Put the string "None" if vis type was not specified in the query.>,
        "visQueryPhrase": <Keywords found in query that were used to detect the visType. Put the string "None" if vis type was not specified in the query.>
        }

        **ALWAYS ADD TOOLTIPS**: Add a tooltip encoding that includes all fields used in the visualization to enhance usability.

        REASONING CHECKLIST (think silently — DO NOT emit in your answer):
        - Which schema columns does the query reference? (use exact casing from the schema table above)
        - What is the analytic task? (derived_value / filter / distribution / trend / correlation / find_extremum)
        - What mark and encoding channels best fit those columns' data types?
        - Are any filters or aggregations implied?
        - Does every attribute in attributeMap appear verbatim in the schema table above?

        EXAMPLE 1
        (fake schema for illustration only — do NOT copy these columns into your answer)
        Schema: month (T temporal, role=time), product (N nominal, role=dimension), revenue (Q numeric, role=metric, unit=USD)
        Query: "monthly revenue by product last year"
        Output: {"query":"monthly revenue by product last year","visList":[{"attributes":["month","product","revenue"],"queryPhrase":["monthly","product","revenue"],"visType":"lineChart","tasks":["trend"],"inferenceType":"implicit","vlSpec":{"$schema":"https://vega.github.io/schema/vega-lite/v5.json","mark":"line","encoding":{"x":{"field":"month","type":"temporal"},"y":{"field":"revenue","type":"quantitative","aggregate":"sum"},"color":{"field":"product","type":"nominal"},"tooltip":[{"field":"month","type":"temporal"},{"field":"product","type":"nominal"},{"field":"revenue","type":"quantitative","aggregate":"sum"}]}}}],"attributeMap":{"month":{"name":"month","queryPhrase":["monthly"],"encode":true,"metric":"attribute_exact_match","inferenceType":"explicit","isAmbiguous":false,"ambiguity":[]},"product":{"name":"product","queryPhrase":["product"],"encode":true,"metric":"attribute_exact_match","inferenceType":"explicit","isAmbiguous":false,"ambiguity":[]},"revenue":{"name":"revenue","queryPhrase":["revenue"],"encode":true,"metric":"attribute_exact_match","inferenceType":"explicit","isAmbiguous":false,"ambiguity":[]}},"taskMap":{"trend":[{"task":"trend","queryPhrase":["monthly","last year"],"values":[],"attributes":["month","revenue"],"operator":"","inferenceType":"implicit"}]},"visType":"None","visQueryPhrase":"None"}

        EXAMPLE 2
        (fake schema for illustration only — do NOT copy these columns into your answer)
        Schema: region (N nominal, role=dimension), sales (Q numeric, role=metric, unit=USD)
        Query: "top region by sales"
        Output: {"query":"top region by sales","visList":[{"attributes":["region","sales"],"queryPhrase":["region","sales"],"visType":"barChart","tasks":["find_extremum","derived_value"],"inferenceType":"implicit","vlSpec":{"$schema":"https://vega.github.io/schema/vega-lite/v5.json","mark":"bar","encoding":{"x":{"field":"region","type":"nominal","sort":"-y"},"y":{"field":"sales","type":"quantitative","aggregate":"sum"},"tooltip":[{"field":"region","type":"nominal"},{"field":"sales","type":"quantitative","aggregate":"sum"}]}}}],"attributeMap":{"region":{"name":"region","queryPhrase":["region"],"encode":true,"metric":"attribute_exact_match","inferenceType":"explicit","isAmbiguous":false,"ambiguity":[]},"sales":{"name":"sales","queryPhrase":["sales"],"encode":true,"metric":"attribute_exact_match","inferenceType":"explicit","isAmbiguous":false,"ambiguity":[]}},"taskMap":{"find_extremum":[{"task":"find_extremum","queryPhrase":["top"],"values":[],"attributes":["sales"],"operator":"MAX","inferenceType":"explicit"}],"derived_value":[{"task":"derived_value","queryPhrase":["sales"],"values":[],"attributes":["sales"],"operator":"SUM","inferenceType":"implicit"}]},"visType":"None","visQueryPhrase":"None"}

        Return ONLY the JSON object. No prose. No code fences.

        <INSERT QUERY HERE>
        """
