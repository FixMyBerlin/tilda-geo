# Inspector charts for static datasets

A static dataset can show values as charts in the inspector. The `meta.ts` holds data only (it is stored as JSON in `MapDatasetUpload.configs`), so it names a chart type and its settings; the components here draw it. Schema: [inspectorChart.schema.ts](inspectorChart.schema.ts).

```ts
inspector: {
  enabled: true,
  rows: [
    // A property with shares as text: `47 % Radweg; 41 % Schutzstreifen; 10 % Kreuzungsbereich` (values under 1 % are left out, the bar shows them as a rest)
    {
      key: 'fuehr_anteile',
      chart: { type: 'shareBar', colors: { Radweg: '#9FDFB1' }, translationKey: 'fuehr' },
    },
    // An own key with several numeric properties
    {
      key: 'composit_nps',
      chart: {
        type: 'pie',
        unit: '%',
        slices: [
          { key: 'nps_positiv', label: 'Positiv', color: '#15803d' },
          { key: 'nps_negativ', label: 'Negativ', color: '#b91c1c' },
        ],
      },
    },
  ],
  translations,
}
```

- `shareBar` replaces the row of its property. Text it cannot read is shown as text. The first entry is shown below the bar until another part is hovered; a click opens the other entries below it.
- The key of a `pie` is no property. It only names the row, for its label in `translations`.
- Use the same color constant for the chart and the layer paint of the dataset, so both match.
