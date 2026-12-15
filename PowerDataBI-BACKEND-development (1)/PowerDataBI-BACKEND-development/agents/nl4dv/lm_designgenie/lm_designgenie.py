class LM_DesignGenie:

    def generate_themed_prompt(self, theme_config):
        """
        Generate a design prompt based on the selected visual theme.

        Args:
            theme_config (dict): Theme configuration from VisualTheme model

        Returns:
            str: Customized design prompt
        """
        config = theme_config.get("config", {})

        # Extract theme details
        color_schemes = config.get("color_schemes", {})
        typography = config.get("typography", {})
        layout = config.get("layout", {})
        grid = config.get("grid", {})
        axis = config.get("axis", {})
        legend_config = config.get("legend", {})
        marks = config.get("marks", {})

        prompt = f"""
                You are a data visualization design expert. Transform the provided visualization into a beautiful chart following the "{theme_config.get('theme_name', 'Custom')}" design theme.

                ## Theme Description:
                {theme_config.get('description', 'Apply modern design principles')}

                ## Your Task:
                Apply the theme's design specifications to the input visualization (available in 'vlSpec') and generate a new Vega-Lite chart specification under 'vlSpec_design' at the same level as 'vlSpec'.

                ## Theme Specifications:

                ### 1. Color Scheme
                - **Categorical Colors**: {color_schemes.get('categorical', [])}
                - **Sequential Scheme**: "{color_schemes.get('sequential', 'blues')}"
                - **Diverging Scheme**: "{color_schemes.get('diverging', 'blueorange')}"

                Apply categorical colors for discrete categories, sequential for continuous scales, and diverging for data with a meaningful midpoint.

                ### 2. Typography
                - **Font Family**: "{typography.get('font_family', 'Inter, sans-serif')}"

                **Title:**
                - Font Size: {typography.get('title', {}).get('font_size', 20)}px
                - Font Weight: {typography.get('title', {}).get('font_weight', 600)}
                - Color: {typography.get('title', {}).get('color', '#1e293b')}
                - Anchor: "{typography.get('title', {}).get('anchor', 'middle')}"
                - Align: "{typography.get('title', {}).get('align', 'center')}"

                **Subtitle:**
                - Font Size: {typography.get('subtitle', {}).get('font_size', 14)}px
                - Font Weight: {typography.get('subtitle', {}).get('font_weight', 400)}
                - Color: {typography.get('subtitle', {}).get('color', '#64748b')}
                - Padding: {typography.get('subtitle', {}).get('padding', 6)}px

                **Axis Titles:**
                - Font Size: {typography.get('axis_title', {}).get('font_size', 13)}px
                - Font Weight: {typography.get('axis_title', {}).get('font_weight', 500)}
                - Color: {typography.get('axis_title', {}).get('color', '#334155')}

                **Axis Labels:**
                - Font Size: {typography.get('axis_labels', {}).get('font_size', 11)}px
                - Font Weight: {typography.get('axis_labels', {}).get('font_weight', 400)}
                - Color: {typography.get('axis_labels', {}).get('color', '#475569')}

                **Legend:**
                - Title Font Size: {typography.get('legend', {}).get('title_font_size', 12)}px
                - Title Font Weight: {typography.get('legend', {}).get('title_font_weight', 500)}
                - Label Font Size: {typography.get('legend', {}).get('label_font_size', 11)}px
                - Title Color: {typography.get('legend', {}).get('title_color', '#334155')}
                - Label Color: {typography.get('legend', {}).get('label_color', '#475569')}

                ### 3. Layout & Spacing
                - **Width**: "{layout.get('width', 'container')}"
                - **Height**: {layout.get('height', 400)}
                - **Background**: "{layout.get('background', '#ffffff')}"
                - **View Background**: "{layout.get('view_background', 'transparent')}"
                - **View Stroke**: "{layout.get('view_stroke', '#e2e8f0')}"
                - **Padding**: {layout.get('padding', {'left': 5, 'right': 5, 'top': 5, 'bottom': 5})}

                ### 4. Grid & Axes
                **Gridlines:**
                - Show: {str(grid.get('show', True)).lower()}
                - Color: "{grid.get('color', '#e2e8f0')}"
                - Opacity: {grid.get('opacity', 1)}
                - Stroke Width: {grid.get('stroke_width', 1)}
                - Dash Pattern: {grid.get('dash', 'None')}

                **Axis:**
                - Domain: {str(axis.get('domain', False)).lower()}
                - Domain Color: "{axis.get('domain_color', '#000000')}"
                - Domain Width: {axis.get('domain_width', 1)}
                - Ticks: {str(axis.get('ticks', False)).lower()}
                - Tick Color: "{axis.get('tick_color', '#cbd5e1')}"
                - Tick Size: {axis.get('tick_size', 0)}
                - Tick Width: {axis.get('tick_width', 0)}
                - Label Padding: {axis.get('label_padding', 8)}

                ### 5. Legend Configuration
                - **Orient**: "{legend_config.get('orient', 'right')}"
                - **Direction**: "{legend_config.get('direction', 'vertical')}"
                - **Fill Color**: "{legend_config.get('fill_color', '#f8fafc')}"
                - **Stroke Color**: "{legend_config.get('stroke_color', '#e2e8f0')}"
                - **Padding**: {legend_config.get('padding', 10)}
                - **Corner Radius**: {legend_config.get('corner_radius', 6)}
                - **Symbol Size**: {legend_config.get('symbol_size', 100)}
                - **Symbol Type**: "{legend_config.get('symbol_type', 'circle')}"

                ### 6. Mark-Specific Styling

                **Bar Charts:**
                - Corner Radius Top Left: {marks.get('bar', {}).get('corner_radius_top_left', 3)}
                - Corner Radius Top Right: {marks.get('bar', {}).get('corner_radius_top_right', 3)}
                - Stroke: "{marks.get('bar', {}).get('stroke', '#ffffff')}"
                - Stroke Width: {marks.get('bar', {}).get('stroke_width', 0.5)}
                - Bin Spacing: {marks.get('bar', {}).get('bin_spacing', 1)}

                **Line Charts:**
                - Stroke Width: {marks.get('line', {}).get('stroke_width', 2.5)}
                - Show Points: {str(marks.get('line', {}).get('point', True)).lower()}
                - Point Size: {marks.get('line', {}).get('point_size', 80)}
                - Interpolation: "{marks.get('line', {}).get('interpolate', 'monotone')}"

                **Scatter Plots:**
                - Point Size: {marks.get('point', {}).get('size', 80)}
                - Opacity: {marks.get('point', {}).get('opacity', 0.85)}
                - Stroke Width: {marks.get('point', {}).get('stroke_width', 1)}
                - Filled: {str(marks.get('point', {}).get('filled', True)).lower()}

                **Area Charts:**
                - Fill Opacity: {marks.get('area', {}).get('fill_opacity', 0.7)}
                - Stroke Width: {marks.get('area', {}).get('stroke_width', 2)}
                - Interpolation: "{marks.get('area', {}).get('interpolate', 'monotone')}"

                ### 7. Autosize Configuration
                {config.get('autosize', {'type': 'fit', 'contains': 'padding'})}

                ## Critical Rules:
                1. **Preserve Data Integrity**: Do NOT change data, fields, aggregations, filters, or transformations
                2. **Preserve Mark Type**: Do NOT change the chart type (bar, line, point, area, etc.)
                3. **Preserve Encodings**: Do NOT add or remove encodings (x, y, color, size, etc.)
                4. **Apply Theme Exactly**: Use the exact colors, fonts, and styling specified above
                5. **Generate Complete Spec**: Include all original properties plus theme enhancements
                6. **Create Intuitive Titles**: Generate clear titles based on the data and analytical task
                7. **Use Placeholder Data**: Keep "data": {{"values": []}} as-is
                8. **Vega-Lite Version**: Ensure the output spec is compatible with Vega-Lite v6
                9. **Interactivity**: Retain any interactivity (tooltips, selections) present in the original spec and if not present then add it
                10. **ALWAYS ADD TOOLTIPS**: If the original spec does not have tooltips, add a tooltip encoding that includes all fields used in the visualization to enhance usability.
                
                ## Output Structure:
                Output a complete JSON with these properties at the same level:

                1. **Preserve all original properties**: query, query_raw, dataset, visList, attributeMap, taskMap, vlSpec, visType, etc.

                2. **vlSpec_design** (NEW): Enhanced Vega-Lite specification with theme applied
                - Must be complete, valid Vega-Lite v6 specification
                - Apply ALL theme specifications exactly as provided
                - Include $schema, data, mark, encoding, config, title, width, height, autosize

                3. **design_checklist** (NEW):
                ```json
                "design_checklist": [
                    {{
                        "type": "text",
                        "text": ["Applied {theme_config.get('theme_name', 'Custom')} theme"]
                    }}
                ]
                ```

                4. **design_successlist** (NEW):
                ```json
                "design_successlist": [
                    {{
                        "type": "text",
                        "content": [
                            "Applied {theme_config.get('theme_name', 'Custom')} color scheme",
                            "Used {typography.get('font_family', 'system')} typography",
                            "Configured layout and spacing per theme",
                            "Applied mark-specific styling",
                            "Set grid and axis properties",
                            "Configured legend styling and positioning"
                        ]
                    }}
                ]
                ```

                5. **design_failurelist** (NEW): [] (empty if all succeeded)

                ## Final Reminders:
                - Output ONLY the complete JSON object
                - Apply the theme specifications EXACTLY as provided
                - Do NOT deviate from the specified colors, fonts, or styling
                - Ensure valid Vega-Lite v6 JSON structure
                - Maintain all original data encodings and analytical intent
                """
        return prompt

    def __init__(self, nl4dv_instance):
        # nl4dv instance
        self.nl4dv_instance = nl4dv_instance
        # ensure themes attribute exists early to avoid attribute errors
        self.themes = {}
        self.prompt = """
            # These charts may be provided in SVG, PDF, PNG, or JPG formats. I want to style a given visualization (Input), either through plain text suggestions or along with uploaded images of example charts as context. Your task consists of two parts:

            ## Part 1 - Internal Style Extraction (No Output)
            Consider you are specialized in extracting design aspects (i.e., all layouts and styling) from images of charts. For each uploaded chart image, extract all visual properties which includes and is not limited to:
            - Fill color, stroke color, fill opacity, and stroke opacity of marks
            - Mark type and shape (e.g., bar, line, point, circle, square, text)
            - Axis properties including:
                - Axis font (title and labels), font size, font style, font weight
                - Axis label angle, label alignment, label color, label opacity, label overlap strategy, and label padding
                - Axis title text, title alignment, title anchor, title color, title padding
                - Axis ticks: visibility, color, size, width, opacity, count, and position (tickBand)
                - Explicit tick values if present
            - Gridline properties: visibility, color, opacity, stroke width, dash pattern, dash offset, band position, and scale reference
            - Legend properties including:
                - Layout orientation (orient), direction (vertical/horizontal)
                - Legend title text, font, font size, font color, and title padding
                - Legend background fill color and border stroke color
                - Legend padding and corner radius
                - Legend label color and explicit legend values
            - Chart title properties:
                - Title text and subtitle text
                - Title and subtitle font, font size, font style, font weight, and color
                - Title and subtitle alignment, anchor, orientation, and subtitle padding
            - Chart size: width and height in pixels
            - Chart background and view (plotting area) fill and stroke colors

            Refer to the below JSON schema or the Vega-Lite documentation at https://vega.github.io/vega-lite/docs/ for details on the above design aspects. Extract every design aspect visible in the chart images; we will use them later in Part 2.
            
            For specific properties, refer to the following URLS:
            
            Marks:
            https://vega.github.io/vega-lite/docs/mark.html
            
            Axis: 
            https://vega.github.io/vega-lite/docs/axis.html

            Encodings:
            https://vega.github.io/vega-lite/docs/encoding.html

            Legends:
            https://vega.github.io/vega-lite/docs/legend.html

            Titles and subtitles:
            https://vega.github.io/vega-lite/docs/title.html

            Chart size and background:
            https://vega.github.io/vega-lite/docs/size.html
            https://vega.github.io/vega-lite/docs/config.html#background
            
            {
                "encoding": {
                    "x": {
                    "description": "Horizontal position of marks.",
                    "example": {
                        "field": "year",
                        "type": "temporal",
                        "scale": "paddingInner: 0.1"
                    }
                    },
                    "y": {
                    "description": "Vertical position of marks.",
                    "example": {
                        "field": "sales",
                        "type": "quantitative"
                    }
                    },
                    "stack": {
                    "description": "Controls stacking of marks. Use 'zero' (default) to stack, 'none' for grouped bar charts, and 'normalize' to stack to 100%.",
                    "example": "none"
                    },
                    "size": {
                    "description": "Size of marks (area, width, or length depending on mark type).",
                    "example": {
                        "field": "population",
                        "type": "quantitative"
                    }
                    },
                    "shape": {
                    "description": "Shape of point marks.",
                    "example": {
                        "field": "type",
                        "type": "nominal"
                    }
                    },
                    "angle": {
                    "description": "Rotation angle of point and text marks.",
                    "example": {
                        "field": "direction",
                        "type": "quantitative"
                    }
                    },
                    "fill": {
                    "description": "Fill color of marks.",
                    "example": {
                        "field": "region",
                        "type": "nominal"
                    }
                    },
                    "stroke": {
                    "description": "Stroke color of marks.",
                    "example": {
                        "field": "border",
                        "type": "nominal"
                    }
                    },
                    "fillOpacity": {
                    "description": "Fill opacity of marks.",
                    "example": {
                        "value": 0.5
                    }
                    },
                    "strokeOpacity": {
                    "description": "Stroke opacity of marks.",
                    "example": {
                        "value": 0.8
                    }
                    },
                    "text": {
                    "description": "Text content for text marks.",
                    "example": {
                        "field": "label",
                        "type": "nominal"
                    }
                    }
                },
                "mark": {
                    "type": {
                    "description": "The mark type to use (e.g., 'bar', 'line', 'point', 'area', 'circle', 'square', 'tick', 'rect', 'rule', 'text', 'geoshape', 'boxplot', 'errorbar', 'errorband').",
                    "example": "bar"
                    },
                    "fill": {
                    "description": "Default fill color. Has higher precedence than 'color'.",
                    "example": "#4682b4"
                    },
                    "stroke": {
                    "description": "Default stroke color. Has higher precedence than 'color'.",
                    "example": "#000000"
                    },
                    "fillOpacity": {
                    "description": "Fill opacity (value between 0 and 1).",
                    "example": 0.5
                    },
                    "strokeOpacity": {
                    "description": "Stroke opacity (value between 0 and 1).",
                    "example": 0.8
                    },
                    "strokeWidth": {
                    "description": "Stroke width in pixels.",
                    "example": 3
                    }
                },
                "chart size": {
                    "width": {
                    "description": "Width of the visualization in pixels.",
                    "example": 400
                    },
                    "height": {
                    "description": "Height of the visualization in pixels.",
                    "example": 300
                    }
                },
                "legend": {
                    "orient": {
                    "description": "Orientation/position of the legend ('left', 'right', 'top', 'bottom', 'none').",
                    "example": "right"
                    },
                    "direction": {
                    "description": "Direction of legend items ('vertical' or 'horizontal').",
                    "example": "vertical"
                    },
                    "title": {
                    "description": "Title for the legend.",
                    "example": "Category"
                    },
                    "fillColor": {
                    "description": "Background fill color for the full legend.",
                    "example": "#f9f9f9"
                    },
                    "strokeColor": {
                    "description": "Border stroke color for the full legend.",
                    "example": "#cccccc"
                    },
                    "padding": {
                    "description": "Padding between the border and content of the legend group.",
                    "example": 10
                    },
                    "cornerRadius": {
                    "description": "Corner radius for the full legend.",
                    "example": 4
                    },
                    "values": {
                    "description": "Explicitly set visible legend values.",
                    "example": [
                        "A",
                        "B",
                        "C"
                    ]
                    },
                    "titleFont": {
                    "description": "Font of the legend title.",
                    "example": "Arial"
                    },
                    "titleFontSize": {
                    "description": "Font size of the legend title.",
                    "example": 14
                    },
                    "titleColor": {
                    "description": "Color of the legend title.",
                    "example": "#333333"
                    },
                    "titlePadding": {
                    "description": "Padding between the legend title and legend content.",
                    "example": 8
                    },
                    "labelColor": {
                    "description": "Font color of legend items (labels).",
                    "example": "#333333"
                    }
                },
                "axis": {
                    "orient": {
                    "description": "Position of the axis ('top', 'bottom', 'left', 'right').",
                    "example": "bottom"
                    },
                    "title": {
                    "description": "Title for the axis.",
                    "example": "Year"
                    },
                    "titleAlign": {
                    "description": "Horizontal text alignment of axis titles.",
                    "example": "center"
                    },
                    "titleAnchor": {
                    "description": "Text anchor position for placing axis titles.",
                    "example": "middle"
                    },
                    "titleFont": {
                    "description": "Font of the axis title.",
                    "example": "Arial"
                    },
                    "titleFontSize": {
                    "description": "Font size of the axis title.",
                    "example": 14
                    },
                    "titleFontStyle": {
                    "description": "Font style of the axis title.",
                    "example": "italic"
                    },
                    "titleFontWeight": {
                    "description": "Font weight of the axis title.",
                    "example": "bold"
                    },
                    "titleColor": {
                    "description": "Color of the axis title.",
                    "example": "#333333"
                    },
                    "titlePadding": {
                    "description": "Padding between the axis title and axis.",
                    "example": 10
                    },
                    "ticks": {
                    "description": "Whether to show ticks on the axis.",
                    "example": True
                    },
                    "tickColor": {
                    "description": "Color of axis ticks.",
                    "example": "#444444"
                    },
                    "tickSize": {
                    "description": "Length in pixels of axis ticks.",
                    "example": 6
                    },
                    "tickWidth": {
                    "description": "Stroke width in pixels of axis ticks.",
                    "example": 1
                    },
                    "tickOpacity": {
                    "description": "Opacity of axis ticks (from 0 to 1).",
                    "example": 0.8
                    },
                    "tickCount": {
                    "description": "A desired number of ticks for continuous axes (not guaranteed).",
                    "example": 10
                    },
                    "tickBand": {
                    "description": "Position of ticks for band scales ('center' or 'extent').",
                    "example": "center"
                    },
                    "values": {
                    "description": "Explicitly set the tick values on the axis.",
                    "example": [
                        2000,
                        2005,
                        2010,
                        2015,
                        2020
                    ]
                    },
                    "labels": {
                    "description": "Whether to display axis tick labels.",
                    "example": True
                    },
                    "labelAngle": {
                    "description": "Rotation angle of axis tick labels in degrees.",
                    "example": 45
                    },
                    "labelAlign": {
                    "description": "Horizontal text alignment of axis labels.",
                    "example": "center"
                    },
                    "labelColor": {
                    "description": "Color of axis tick labels.",
                    "example": "#333333"
                    },
                    "labelFont": {
                    "description": "Font name for axis tick labels.",
                    "example": "Arial"
                    },
                    "labelFontSize": {
                    "description": "Font size in pixels for axis tick labels.",
                    "example": 12
                    },
                    "labelFontStyle": {
                    "description": "Font style for axis tick labels.",
                    "example": "italic"
                    },
                    "labelFontWeight": {
                    "description": "Font weight for axis tick labels.",
                    "example": "bold"
                    },
                    "labelOpacity": {
                    "description": "Opacity of axis tick labels.",
                    "example": 1
                    },
                    "labelOverlap": {
                    "description": "Strategy to reduce label overlap.",
                    "example": "greedy"
                    },
                    "labelPadding": {
                    "description": "Padding in pixels between axis and label.",
                    "example": 4
                    }
                },
                "grid": {
                    "show": {
                    "description": "Whether to display grid lines for the axis.",
                    "example": True
                    },
                    "color": {
                    "description": "Color of the grid lines.",
                    "example": "#dddddd"
                    },
                    "opacity": {
                    "description": "Opacity of the grid lines (0 to 1).",
                    "example": 0.3
                    },
                    "width": {
                    "description": "Stroke width of the grid lines in pixels.",
                    "example": 1
                    },
                    "dash": {
                    "description": "Dash pattern for the grid lines (e.g., [4,2] for dashed lines).",
                    "example": [
                        4,
                        2
                    ]
                    },
                    "dashOffset": {
                    "description": "Offset in pixels for dash pattern start.",
                    "example": 0
                    },
                    "bandPosition": {
                    "description": "For band scales, position of grid lines in each band (0-1, e.g., 0.5 = center).",
                    "example": 0.5
                    },
                    "scale": {
                    "description": "Name of the scale the grid lines are based on (useful in dual-axis charts).",
                    "example": "y"
                    }
                },
                "title": {
                    "text": {
                    "description": "Main title text for the chart.",
                    "example": "A Simple Bar Chart"
                    },
                    "subtitle": {
                    "description": "Subtitle text for the chart.",
                    "example": "Data from 2020"
                    },
                    "anchor": {
                    "description": "Anchor position for the title ('start', 'middle', 'end').",
                    "example": "start"
                    },
                    "align": {
                    "description": "Horizontal text alignment for title text.",
                    "example": "center"
                    },
                    "color": {
                    "description": "Text color for title text.",
                    "example": "#222222"
                    },
                    "font": {
                    "description": "Font name for title text.",
                    "example": "Arial"
                    },
                    "fontSize": {
                    "description": "Font size in pixels for title text.",
                    "example": 18
                    },
                    "fontStyle": {
                    "description": "Font style for title text.",
                    "example": "italic"
                    },
                    "fontWeight": {
                    "description": "Font weight for title text.",
                    "example": "bold"
                    },
                    "orient": {
                    "description": "Default title orientation.",
                    "example": "top"
                    },
                    "subtitleColor": {
                    "description": "Text color for subtitle text.",
                    "example": "#666666"
                    },
                    "subtitleFont": {
                    "description": "Font name for subtitle text.",
                    "example": "Arial"
                    },
                    "subtitleFontSize": {
                    "description": "Font size in pixels for subtitle text.",
                    "example": 14
                    },
                    "subtitleFontStyle": {
                    "description": "Font style for subtitle text.",
                    "example": "italic"
                    },
                    "subtitleFontWeight": {
                    "description": "Font weight for subtitle text.",
                    "example": "normal"
                    },
                    "subtitlePadding": {
                    "description": "Padding in pixels between title and subtitle text.",
                    "example": 6
                    }
                },
                "config": {
                    "background": {
                    "description": "CSS color property for the chart background.",
                    "example": "#ffffff"
                    },
                    "view": {
                    "fill": {
                        "description": "Background color for the chart's plotting area (view rectangle).",
                        "example": "#eeeeee"
                    },
                    "stroke": {
                        "description": "Border color of the chart's plotting area (view rectangle). This controls the chart border color.",
                        "example": "#000000"
                    }
                }
            }

            ## Part 2 - Transform a Visualization (Input) into a Design-Aware Visualization (Output) based on Example Charts (uploaded in Part 1) and corresponding User Instructions.
            After completing the extraction in Part 1, read the user's natural language instructions describing which styles to extract (or not) from which charts and how to combine or apply them into the input visualization. Examples of such instructions include:

            - "Use everything (i.e., all designs (styling and layout) from this chart)."
            - "Use the font style (size, family, and weight) of axis labels."
            - "Use the gridline style."
            - "Use the legend layout and styling but place it on the left instead."

            ### Main requirements:
            - Apply all instructions to the input visualization (available in the 'vlSpec' property value) and generate a new Vega-Lite chart specification under a new property called 'vlSpec_design', and insert it at the same level as 'vlSpec' in the output JSON.
            - Ensure a complete, correct Vega-Lite specification with valid properties.
            - Note, you are only applying design aspects (i.e., styles, layouts, and positions) into the output visualization; you are NOT supposed to use any content (e.g., data or texts of titles, subtitles, labels) from the charts that are uploaded as design context. For example, if an instruction is to extract style and layout of the title, you must extract only those, but come up with an intuitive title based on the visualization encodings and the actual dataset.
            - There may be more than one chart uploaded along with corresponding natural language instructions; these will be available in a sequence of chart-text pairs, i.e., chart 1-text 1-chart 2-text 2-chart 3-text 3 and so on. You must process these accordingly but still generate exactly one design-aware visualization as output.
            - Insert a new property called "design_checklist", at the same level as 'vlSpec' in the output JSON, with a copy of the input design context amd instructions provided by the user, i.e., the example charts and/or natural language-based 'text' instructions. This is essentially a structured list of items that the user asked. You can follow the below syntax (note: this is only an example): 

                "design_checklist": [{
                        "type": "chart",
                        "name": "chart 1",
                        "content": ["Use everything except legend's styling."]
                    },
                    {
                        "type": "chart",
                        "name": "chart 2",
                        "content": ["Use legend's styling."]
                    },
                    {
                        "type": "text",
                        "text": ["Do not include a legend title."]
                    }
                ]

            - Insert a new property called "design_successlist", at the same level as 'vlSpec' in the output JSON, with a structured record of all design aspects you extracted from the uploaded example charts and/or applied to the input chart. Follow the below syntax:

                "design_successlist": {
                    { "type": "chart", "name": "chart 1", "content": ["Used font styles.", "Used axes styles."] },
                    { "type": "chart", "name": "chart 2", "content": ["Used legend layout and style."] },
                    { "type": "text", "content": ["Removed chart title.", "Removed ticks on both axes."] },
                }

            - In the input visualization, the design elements including title, subtitle, legend, axes labels, ticks, backgrounds, etc, are generally Vega-Lite defaults and no special setting was done on them; thus, feel free to modify these based on user's design instructions without hesitation. However, don't add new design aspects, unless explicitly asked.
            - Note that not all design aspects can be extracted or applied. This may be because of visualization design principles, e.g., if a correlation task is being visualized, then a scatterplot is a correct choice; a user's instruction to change to a barchart is not correct, and should not be considered. Additionally, conflicts may arise when trying to modify the input visualization's design based on user's natural language instructions to modify this design. For example, if chart 1's instructions ask adding a title but chart 2's instructions ask removing one, then it is a conflict. Another conflict could arise when the example chart has only blue-colored marks but the input visualization has two types of mark colors (each color corresponding to one category). In such scenarios, try your best to resolve the conflicts WITHOUT compromising the intent and effectiveness of the input visualization. If a conflict cannot be resolved, do NOT override the input visualization's design; instead, Insert a new property called "design_failurelist", at the same level as 'vlSpec' in the output JSON, with a record of what design aspects could not be extracted or applied due to conflicts or errors. Follow the below syntax:

                "design_failurelist": {
                    { "type": "chart", "name": "chart 1", "content": ["Could not use color scheme."] },
                    { "type": "text", "content": ["Cannot change to bar chart."] }
                }

            - Ensure that the 'design_successlist' will keep a record of all successfully extracted and applied designs and the 'design_failurelist' will keep a record of all associated errors and conflicts.

            ### Additional requirements:
            - Generate exactly one, valid Vega-Lite JSON specification.
            - For any style properties not mentioned in the user's instructions, use Vega-Lite's default values.
            - Strictly select and apply only the extracted styles explicitly requested by the user.
            - Use "data": { "values": [] } as a placeholder if the actual data is unknown.
            - Do not hallucinate or infer any properties that are not visible in the chart images or not extracted in Part 1. You can only add properties if they are necessary for the properties listed in Part 1.

            # Final Output
            - Output a consolidated JSON including the input specification comprising dataset and query information, output specification comprising attributeList, taskMap, and visList, and the new design-focused properties 'vlSpec_design', 'design_checklist', 'design_successlist', and 'design_failurelist'. You are supposed to put all of these properties at the same nesting level in the output JSON. Do not miss any single property and always stay consistent with the output format.
            - Do not output intermediate extraction data or explanations.
        }
        """

        self.themes = {
            "professional": {
                "theme_name": "Modern Professional",
                "description": "Clean, corporate design with subtle colors and professional typography",
                "config": {
                    "color_schemes": {
                        "categorical": [
                            "#2563eb",
                            "#7c3aed",
                            "#db2777",
                            "#ea580c",
                            "#059669",
                            "#0891b2",
                        ],
                        "sequential": "blues",
                        "diverging": "blueorange",
                    },
                    "typography": {
                        "font_family": "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
                        "title": {
                            "font_size": 20,
                            "font_weight": 600,
                            "color": "#1e293b",
                            "anchor": "middle",
                            "align": "center",
                        },
                        "subtitle": {
                            "font_size": 14,
                            "font_weight": 400,
                            "color": "#64748b",
                            "padding": 6,
                        },
                        "axis_title": {
                            "font_size": 13,
                            "font_weight": 500,
                            "color": "#334155",
                        },
                        "axis_labels": {
                            "font_size": 11,
                            "font_weight": 400,
                            "color": "#475569",
                        },
                        "legend": {
                            "title_font_size": 12,
                            "title_font_weight": 500,
                            "label_font_size": 11,
                            "title_color": "#334155",
                            "label_color": "#475569",
                        },
                    },
                    "layout": {
                        "width": "container",
                        "height": 400,
                        "background": "#ffffff",
                        "view_background": "transparent",
                        "view_stroke": "#e2e8f0",
                        "padding": {"left": 5, "right": 5, "top": 5, "bottom": 5},
                    },
                    "grid": {
                        "show": True,
                        "color": "#e2e8f0",
                        "opacity": 1,
                        "stroke_width": 1,
                        "dash": None,
                    },
                    "axis": {
                        "domain": False,
                        "ticks": False,
                        "tick_color": "#cbd5e1",
                        "tick_size": 0,
                        "label_padding": 8,
                    },
                    "legend": {
                        "orient": "right",
                        "direction": "vertical",
                        "fill_color": "#f8fafc",
                        "stroke_color": "#e2e8f0",
                        "padding": 10,
                        "corner_radius": 6,
                        "symbol_size": 100,
                    },
                    "marks": {
                        "bar": {
                            "corner_radius_top_left": 3,
                            "corner_radius_top_right": 3,
                            "stroke": "#ffffff",
                            "stroke_width": 0.5,
                            "bin_spacing": 1,
                        },
                        "line": {
                            "stroke_width": 2.5,
                            "point": True,
                            "point_size": 80,
                            "interpolate": "monotone",
                        },
                        "point": {"size": 80, "opacity": 0.85, "stroke_width": 1},
                        "area": {
                            "fill_opacity": 0.7,
                            "stroke_width": 2,
                            "interpolate": "monotone",
                        },
                    },
                    "autosize": {"type": "fit", "contains": "padding"},
                },
            },
            "dark_mode": {
                "theme_name": "Dark Mode",
                "description": "Sleek dark theme with vibrant accent colors for modern applications",
                "config": {
                    "color_schemes": {
                        "categorical": [
                            "#60a5fa",
                            "#a78bfa",
                            "#f472b6",
                            "#fb923c",
                            "#34d399",
                            "#22d3ee",
                        ],
                        "sequential": "viridis",
                        "diverging": "purpleorange",
                    },
                    "typography": {
                        "font_family": "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
                        "title": {
                            "font_size": 22,
                            "font_weight": 700,
                            "color": "#f1f5f9",
                            "anchor": "middle",
                            "align": "center",
                        },
                        "subtitle": {
                            "font_size": 14,
                            "font_weight": 400,
                            "color": "#94a3b8",
                            "padding": 8,
                        },
                        "axis_title": {
                            "font_size": 13,
                            "font_weight": 600,
                            "color": "#cbd5e1",
                        },
                        "axis_labels": {
                            "font_size": 11,
                            "font_weight": 400,
                            "color": "#94a3b8",
                        },
                        "legend": {
                            "title_font_size": 12,
                            "title_font_weight": 600,
                            "label_font_size": 11,
                            "title_color": "#cbd5e1",
                            "label_color": "#94a3b8",
                        },
                    },
                    "layout": {
                        "width": "container",
                        "height": 400,
                        "background": "#0f172a",
                        "view_background": "#1e293b",
                        "view_stroke": "#334155",
                        "padding": {"left": 5, "right": 5, "top": 5, "bottom": 5},
                    },
                    "grid": {
                        "show": True,
                        "color": "#334155",
                        "opacity": 0.6,
                        "stroke_width": 1,
                        "dash": None,
                    },
                    "axis": {
                        "domain": False,
                        "ticks": False,
                        "tick_color": "#475569",
                        "tick_size": 0,
                        "label_padding": 8,
                    },
                    "legend": {
                        "orient": "right",
                        "direction": "vertical",
                        "fill_color": "#1e293b",
                        "stroke_color": "#334155",
                        "padding": 12,
                        "corner_radius": 8,
                        "symbol_size": 100,
                    },
                    "marks": {
                        "bar": {
                            "corner_radius_top_left": 4,
                            "corner_radius_top_right": 4,
                            "stroke": "#1e293b",
                            "stroke_width": 1,
                            "bin_spacing": 2,
                        },
                        "line": {
                            "stroke_width": 3,
                            "point": True,
                            "point_size": 100,
                            "interpolate": "monotone",
                        },
                        "point": {
                            "size": 100,
                            "opacity": 0.9,
                            "stroke_width": 2,
                            "stroke": "#1e293b",
                        },
                        "area": {
                            "fill_opacity": 0.6,
                            "stroke_width": 3,
                            "interpolate": "monotone",
                        },
                    },
                    "autosize": {"type": "fit", "contains": "padding"},
                },
            },
            "minimalist": {
                "theme_name": "Minimalist",
                "description": "Ultra-clean design with maximum data-ink ratio and minimal decorations",
                "config": {
                    "color_schemes": {
                        "categorical": [
                            "#000000",
                            "#666666",
                            "#999999",
                            "#cccccc",
                            "#525252",
                            "#737373",
                        ],
                        "sequential": "greys",
                        "diverging": "brownbluegreen",
                    },
                    "typography": {
                        "font_family": "Helvetica Neue, Helvetica, Arial, sans-serif",
                        "title": {
                            "font_size": 18,
                            "font_weight": 500,
                            "color": "#000000",
                            "anchor": "start",
                            "align": "left",
                        },
                        "subtitle": {
                            "font_size": 12,
                            "font_weight": 400,
                            "color": "#666666",
                            "padding": 4,
                        },
                        "axis_title": {
                            "font_size": 12,
                            "font_weight": 500,
                            "color": "#000000",
                        },
                        "axis_labels": {
                            "font_size": 10,
                            "font_weight": 400,
                            "color": "#333333",
                        },
                        "legend": {
                            "title_font_size": 11,
                            "title_font_weight": 500,
                            "label_font_size": 10,
                            "title_color": "#000000",
                            "label_color": "#333333",
                        },
                    },
                    "layout": {
                        "width": "container",
                        "height": 350,
                        "background": "#ffffff",
                        "view_background": "transparent",
                        "view_stroke": "transparent",
                        "padding": {"left": 5, "right": 5, "top": 5, "bottom": 5},
                    },
                    "grid": {
                        "show": True,
                        "color": "#e0e0e0",
                        "opacity": 0.5,
                        "stroke_width": 0.5,
                        "dash": None,
                    },
                    "axis": {
                        "domain": True,
                        "domain_color": "#000000",
                        "domain_width": 1,
                        "ticks": False,
                        "tick_size": 0,
                        "label_padding": 6,
                    },
                    "legend": {
                        "orient": "bottom",
                        "direction": "horizontal",
                        "fill_color": "transparent",
                        "stroke_color": "transparent",
                        "padding": 0,
                        "corner_radius": 0,
                        "symbol_size": 80,
                        "symbol_stroke_width": 1.5,
                    },
                    "marks": {
                        "bar": {
                            "corner_radius_top_left": 0,
                            "corner_radius_top_right": 0,
                            "stroke": "transparent",
                            "stroke_width": 0,
                            "bin_spacing": 0,
                        },
                        "line": {
                            "stroke_width": 1.5,
                            "point": False,
                            "interpolate": "linear",
                        },
                        "point": {
                            "size": 50,
                            "opacity": 1,
                            "stroke_width": 1.5,
                            "filled": False,
                        },
                        "area": {
                            "fill_opacity": 0.3,
                            "stroke_width": 1.5,
                            "interpolate": "linear",
                        },
                    },
                    "autosize": {"type": "fit", "contains": "padding"},
                },
            },
            "vibrant": {
                "theme_name": "Vibrant Playful",
                "description": "Colorful, energetic design with bold colors and rounded shapes",
                "config": {
                    "color_schemes": {
                        "categorical": [
                            "#ff6b6b",
                            "#4ecdc4",
                            "#ffe66d",
                            "#a8e6cf",
                            "#ff8b94",
                            "#c7ceea",
                        ],
                        "sequential": "warmcool",
                        "diverging": "pinkyellowgreen",
                    },
                    "typography": {
                        "font_family": "Poppins, Montserrat, system-ui, sans-serif",
                        "title": {
                            "font_size": 24,
                            "font_weight": 700,
                            "color": "#2d3436",
                            "anchor": "middle",
                            "align": "center",
                        },
                        "subtitle": {
                            "font_size": 15,
                            "font_weight": 500,
                            "color": "#636e72",
                            "padding": 8,
                        },
                        "axis_title": {
                            "font_size": 14,
                            "font_weight": 600,
                            "color": "#2d3436",
                        },
                        "axis_labels": {
                            "font_size": 12,
                            "font_weight": 500,
                            "color": "#636e72",
                        },
                        "legend": {
                            "title_font_size": 13,
                            "title_font_weight": 600,
                            "label_font_size": 12,
                            "title_color": "#2d3436",
                            "label_color": "#636e72",
                        },
                    },
                    "layout": {
                        "width": "container",
                        "height": 420,
                        "background": "#fef9f3",
                        "view_background": "#ffffff",
                        "view_stroke": "#dfe6e9",
                        "padding": {"left": 10, "right": 10, "top": 10, "bottom": 10},
                    },
                    "grid": {
                        "show": True,
                        "color": "#dfe6e9",
                        "opacity": 0.8,
                        "stroke_width": 1.5,
                        "dash": [4, 4],
                    },
                    "axis": {
                        "domain": False,
                        "ticks": True,
                        "tick_color": "#b2bec3",
                        "tick_size": 5,
                        "tick_width": 2,
                        "label_padding": 10,
                    },
                    "legend": {
                        "orient": "right",
                        "direction": "vertical",
                        "fill_color": "#ffffff",
                        "stroke_color": "#dfe6e9",
                        "padding": 15,
                        "corner_radius": 12,
                        "symbol_size": 120,
                    },
                    "marks": {
                        "bar": {
                            "corner_radius_top_left": 8,
                            "corner_radius_top_right": 8,
                            "stroke": "#ffffff",
                            "stroke_width": 2,
                            "bin_spacing": 3,
                        },
                        "line": {
                            "stroke_width": 4,
                            "point": True,
                            "point_size": 120,
                            "interpolate": "monotone",
                        },
                        "point": {
                            "size": 120,
                            "opacity": 1,
                            "stroke_width": 3,
                            "stroke": "#ffffff",
                        },
                        "area": {
                            "fill_opacity": 0.8,
                            "stroke_width": 3,
                            "interpolate": "monotone",
                        },
                    },
                    "autosize": {"type": "fit", "contains": "padding"},
                },
            },
            "corporate": {
                "theme_name": "Corporate Executive",
                "description": "Sophisticated, boardroom-ready design with muted tones and elegant styling",
                "config": {
                    "color_schemes": {
                        "categorical": [
                            "#1e3a5f",
                            "#2e5c8a",
                            "#4a7ba7",
                            "#6a9ab8",
                            "#8bb4c8",
                            "#a9c9d9",
                        ],
                        "sequential": "teals",
                        "diverging": "bluered",
                    },
                    "typography": {
                        "font_family": "Georgia, Times New Roman, serif",
                        "title": {
                            "font_size": 22,
                            "font_weight": 700,
                            "color": "#1a1a2e",
                            "anchor": "start",
                            "align": "left",
                        },
                        "subtitle": {
                            "font_size": 14,
                            "font_weight": 400,
                            "color": "#555555",
                            "padding": 5,
                        },
                        "axis_title": {
                            "font_size": 13,
                            "font_weight": 600,
                            "color": "#2c2c2c",
                        },
                        "axis_labels": {
                            "font_size": 11,
                            "font_weight": 400,
                            "color": "#4a4a4a",
                        },
                        "legend": {
                            "title_font_size": 12,
                            "title_font_weight": 600,
                            "label_font_size": 11,
                            "title_color": "#2c2c2c",
                            "label_color": "#4a4a4a",
                        },
                    },
                    "layout": {
                        "width": "container",
                        "height": 450,
                        "background": "#f5f5f0",
                        "view_background": "#ffffff",
                        "view_stroke": "#d4d4d4",
                        "padding": {"left": 5, "right": 5, "top": 5, "bottom": 5},
                    },
                    "grid": {
                        "show": True,
                        "color": "#d4d4d4",
                        "opacity": 0.7,
                        "stroke_width": 1,
                        "dash": None,
                    },
                    "axis": {
                        "domain": True,
                        "domain_color": "#8c8c8c",
                        "domain_width": 1,
                        "ticks": True,
                        "tick_color": "#8c8c8c",
                        "tick_size": 4,
                        "tick_width": 1,
                        "label_padding": 8,
                    },
                    "legend": {
                        "orient": "top",
                        "direction": "horizontal",
                        "fill_color": "#fafafa",
                        "stroke_color": "#d4d4d4",
                        "padding": 12,
                        "corner_radius": 4,
                        "symbol_size": 100,
                        "symbol_type": "square",
                    },
                    "marks": {
                        "bar": {
                            "corner_radius_top_left": 2,
                            "corner_radius_top_right": 2,
                            "stroke": "#e8e8e8",
                            "stroke_width": 1,
                            "bin_spacing": 2,
                        },
                        "line": {
                            "stroke_width": 2,
                            "point": True,
                            "point_size": 70,
                            "interpolate": "monotone",
                        },
                        "point": {
                            "size": 70,
                            "opacity": 0.95,
                            "stroke_width": 1.5,
                            "filled": True,
                        },
                        "area": {
                            "fill_opacity": 0.5,
                            "stroke_width": 2,
                            "interpolate": "monotone",
                        },
                    },
                    "autosize": {"type": "fit", "contains": "padding"},
                },
            },
        }
        self.default_design_prompt = self.generate_themed_prompt(
            self.themes.get("vibrant")
        )
