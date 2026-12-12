// Only the ECharts pieces Kumo's TimeseriesChart needs, to keep the bundle small.
import { BarChart, LineChart } from 'echarts/charts'
import {
  AxisPointerComponent,
  BrushComponent,
  GridComponent,
  MarkLineComponent,
  ToolboxComponent,
  TooltipComponent,
} from 'echarts/components'
import * as echarts from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([
  BarChart,
  LineChart,
  GridComponent,
  TooltipComponent,
  MarkLineComponent,
  AxisPointerComponent,
  BrushComponent,
  ToolboxComponent,
  CanvasRenderer,
])

export { echarts }
