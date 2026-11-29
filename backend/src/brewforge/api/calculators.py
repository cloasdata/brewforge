from typing import ClassVar

from litestar import Controller, post
from litestar.status_codes import HTTP_200_OK

from brewforge.schemas import (
    CarbonationCalcRequest,
    CarbonationSchema,
    HydrometerCalcRequest,
    HydrometerCalcResponse,
    RefractometerCalcRequest,
    RefractometerCalcResponse,
)
from brewforge.services import brewing_math as bm


class CalculatorsController(Controller):
    path = "/api/calculators"
    tags: ClassVar[list[str]] = ["Brewing Calculators"]

    @post("/refractometer", status_code=HTTP_200_OK)
    async def refractometer(self, data: RefractometerCalcRequest) -> RefractometerCalcResponse:
        apparent_fg = round(
            bm.refractometer_fermenting_to_plato(
                data.og_plato, data.current_brix, data.wort_correction_factor
            ),
            2,
        )
        evg, real_fg, abv, kcal = bm.calculate_attenuation_and_abv(data.og_plato, apparent_fg)
        return RefractometerCalcResponse(
            apparent_fg_plato=apparent_fg,
            real_fg_plato=real_fg,
            apparent_attenuation_pct=evg,
            abv_pct=abv,
            kcal_per_100ml=kcal,
        )

    @post("/hydrometer", status_code=HTTP_200_OK)
    async def hydrometer(self, data: HydrometerCalcRequest) -> HydrometerCalcResponse:
        corrected = round(
            bm.hydrometer_temp_correction(
                data.measured_plato, data.measured_temp_c, data.calibration_temp_c
            ),
            2,
        )
        return HydrometerCalcResponse(
            corrected_plato=corrected,
            corrected_sg=round(bm.plato_to_sg(corrected), 4),
        )

    @post("/carbonation", status_code=HTTP_200_OK)
    async def carbonation(self, data: CarbonationCalcRequest) -> CarbonationSchema:
        result = bm.calculate_carbonation(
            volume_l=data.volume_l,
            target_co2_g_l=data.target_co2_g_l,
            temp_c=data.temp_c,
            og_plato=data.og_plato,
            fg_plato=data.fg_plato,
        )
        return CarbonationSchema(
            target_co2_g_l=result.target_co2_g_l,
            residual_co2_g_l=result.residual_co2_g_l,
            missing_co2_g_l=result.missing_co2_g_l,
            keg_pressure_bar=result.keg_pressure_bar,
            sugar_g_per_l=result.sugar_g_per_l,
            sugar_total_g=result.sugar_total_g,
            dextrose_g_per_l=result.dextrose_g_per_l,
            dextrose_total_g=result.dextrose_total_g,
            speise_total_l=result.speise_total_l,
        )
