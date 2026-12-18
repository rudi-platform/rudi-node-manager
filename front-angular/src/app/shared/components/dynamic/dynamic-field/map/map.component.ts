import { GeoJsonFeature, MapBoundingBox, MapValue } from '@/app/core/models/dynamicForm.type'
import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core'
import { ButtonComponent } from '@/app/shared/components/button/button.component'
import Feature from 'ol/Feature'
import Map from 'ol/Map'
import View from 'ol/View'
import GeoJSON from 'ol/format/GeoJSON'
import Draw, { createBox } from 'ol/interaction/Draw'
import Modify from 'ol/interaction/Modify'
import TileLayer from 'ol/layer/Tile'
import VectorLayer from 'ol/layer/Vector'
import OSM from 'ol/source/OSM'
import VectorSource from 'ol/source/Vector'
import { fromLonLat } from 'ol/proj'
import type Geometry from 'ol/geom/Geometry'

const DEFAULT_LAT = 48.11285581395178
const DEFAULT_LNG = -1.6777706355499762
const DEFAULT_ZOOM = 12

const MAP_PROJECTION = 'EPSG:3857'
const DATA_PROJECTION = 'EPSG:4326'

type DrawMode = 'rectangle' | 'polygon'

@Component({
  selector: 'app-map',
  imports: [ButtonComponent],
  templateUrl: './map.component.html',
  styleUrl: './map.component.scss',
})
export class MapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() value?: MapValue
  @Input() readOnly = false
  @Output() valueChange = new EventEmitter<MapValue | undefined>()

  @ViewChild('mapContainer', { static: true }) mapContainer!: ElementRef<HTMLDivElement>

  activeMode: DrawMode | null = null

  private map?: Map
  private source?: VectorSource
  private modify?: Modify
  private draw?: Draw
  private readonly geoJson = new GeoJSON()
  private ready = false

  ngAfterViewInit(): void {
    this.source = new VectorSource()

    this.map = new Map({
      target: this.mapContainer.nativeElement,
      layers: [new TileLayer({ source: new OSM() }), new VectorLayer({ source: this.source })],
      view: new View({
        center: fromLonLat([DEFAULT_LNG, DEFAULT_LAT]),
        zoom: DEFAULT_ZOOM,
      }),
      controls: [],
    })

    if (!this.readOnly) {
      this.modify = new Modify({ source: this.source })
      this.map.addInteraction(this.modify)
      this.modify.on('modifyend', () => this.emit())
    }

    this.ready = true
    this.loadValue()

    setTimeout(() => this.map?.updateSize())
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.ready) return
    if (changes['value']) this.loadValue()
  }

  ngOnDestroy(): void {
    this.map?.setTarget()
    this.map = undefined
  }

  setDrawMode(mode: DrawMode): void {
    if (this.readOnly || !this.map || !this.source) return
    if (this.activeMode === mode) {
      this.stopDraw()
      return
    }
    this.stopDraw()
    this.activeMode = mode

    this.draw = new Draw({
      source: this.source,
      type: mode === 'rectangle' ? 'Circle' : 'Polygon',
      geometryFunction: mode === 'rectangle' ? createBox() : undefined,
    })
    this.draw.on('drawstart', () => this.source?.clear())
    this.draw.on('drawend', () => {
      this.stopDraw()
      setTimeout(() => this.emit())
    })
    this.map.addInteraction(this.draw)
  }

  clear(): void {
    if (this.readOnly) return
    this.stopDraw()
    this.source?.clear()
    this.emit()
  }

  private stopDraw(): void {
    if (this.draw && this.map) this.map.removeInteraction(this.draw)
    this.draw = undefined
    this.activeMode = null
  }

  private loadValue(): void {
    if (!this.source) return
    this.source.clear()

    const geography = this.value
    if (!geography) return

    const feature = geography.geographic_distribution
    if (!feature) return

    const olFeature = this.geoJson.readFeature(feature, {
      dataProjection: DATA_PROJECTION,
      featureProjection: MAP_PROJECTION,
    }) as Feature<Geometry>
    this.source.addFeature(olFeature)
  }

  private emit(): void {
    this.valueChange.emit(this.serialize())
  }

  private serialize(): MapValue | undefined {
    const features = this.source?.getFeatures() ?? []
    const feature = features[0]
    const geometry = feature?.getGeometry()
    if (!feature || !geometry) return undefined

    const geographic_distribution = {
      ...(this.geoJson.writeFeatureObject(feature, {
        dataProjection: DATA_PROJECTION,
        featureProjection: MAP_PROJECTION,
      }) as GeoJsonFeature),
      properties: {},
    }

    const extent = geometry.clone().transform(MAP_PROJECTION, DATA_PROJECTION).getExtent()
    const bounding_box: MapBoundingBox = {
      west_longitude: extent[0],
      south_latitude: extent[1],
      east_longitude: extent[2],
      north_latitude: extent[3],
    }

    return { bounding_box, geographic_distribution, projection: 'WGS 84' }
  }
}
